# DATABASE_SCHEMA.md — VISTORA PostgreSQL / Supabase Schema

> **Last Updated:** 2026-12-04
> **Database Engine:** PostgreSQL (Supabase)
> **Authoritative Files:** [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql) (26 sections), [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql), & [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql) (Phase 2 Storefront migration)
> **Execution Status:** SQL Prepared — Pending Manual Execution of `supabase_fix_admin_permissions.sql` by Owner in Supabase SQL Editor

---

## 1. Schema Design Principles

1. **Single Consolidated Script:** All Phase 1 extensions, enums, tables, indexes, triggers, `SECURITY DEFINER` RPCs, RLS policies, Storage buckets/policies, essential seed data, Super Admin bootstrap procedure, and verification queries live in `database_setup.sql`. *(Supersedes the earlier draft files in `supabase/`.)*
2. **Data Integrity:** `uuid` primary keys (`gen_random_uuid()`), `numeric(12,2)` INR money fields, `timestamptz` timestamps, `CHECK` constraints (including `selling_price <= mrp` and `stock_quantity >= 0`), and `ON DELETE RESTRICT` on referenced catalog/order/supplier records.
3. **Optional Variants:** `inventory` uses partial unique indexes (`uq_inventory_product_default` and `uq_inventory_variant`) so products with 0 variants and products with N variants are both supported without forced dummy variants.
4. **Immutable Historical Snapshots:** `orders`, `order_items`, `order_status_history`, `invoices`, `invoice_items`, `invoice_tax_breakdowns`, `inventory_movements`, and `admin_activity_logs` preserve point-in-time prices, taxes, addresses, and audit trails and are protected against deletion/tampering by RLS.

---

## 2. Implemented Tables (`database_setup.sql`)

### Section 4: Admin Profiles, Roles & Permissions
1. `profiles` — 1:1 with `auth.users(id)`, `account_type` (`customer | staff | admin`), `is_active` (protected by `protect_profile_privilege_columns()` trigger).
2. `roles` — System & custom roles (`super_admin`, `admin`, and 7 future staff roles).
3. `permissions` — Granular `(resource, action)` matrix across all admin modules.
4. `role_permissions` — Role-to-permission join table.
5. `user_roles` — User-to-role assignment table.
6. `staff_profiles` — Future Phase 4 staff metadata foundation.

### Section 5: Brands & Categories
7. `brands` — Multi-brand beauty labels (`logo_url`, `logo_path`, `is_active`, `is_archived`).
8. `categories` — Self-referencing parent categories & subcategories (`parent_id`, cycle-prevention trigger `prevent_category_cycle()`).

### Section 6: Products, Images & Variants
9. `products` — `sku`, `barcode`, `mrp`, `selling_price`, generated `discount_percent`, `tax_class_id`, `has_variants`, `skin_types[]`, `concerns[]`, `is_featured`, `is_best_seller`, `is_new_arrival`, `is_active`, `is_archived`.
10. `product_variants` — Optional variations (`shade_name`, `colour_name`, `colour_hex`, `size_label`, `volume_label`, `weight_label`, `pack_size`, `custom_attribute_name/value`, `mrp`, `selling_price`).
11. `product_images` — Multiple gallery images per product with `storage_path`, `sort_order`, and `ensure_single_primary_image()` trigger.

### Section 7: Suppliers & Purchasing
12. `suppliers` — Supplier contact, address, GSTIN, notes, status.
13. `supplier_products` — Supplier-to-product/variant sourcing link with `supplier_sku`, `cost_price`, `min_order_qty`, `lead_time_days`.
14. `purchase_orders` & 15. `purchase_order_items` — Procurement tracking & stock receiving.

### Section 8: Inventory
16. `inventory` — `stock_quantity`, `reserved_quantity <= stock_quantity`, `low_stock_threshold`.
17. `inventory_movements` — Immutable stock ledger (`initial_stock`, `purchase_received`, `stock_addition`, `stock_reduction`, `manual_adjustment`, `order_placed`, `order_cancelled`, `return_restocked`, `damage_expired`).

### Section 9: Tax Configuration (Indian GST)
18. `tax_classes` — Tax class & HSN definitions.
19. `tax_rates` — `total_gst_rate`, `cgst_rate`, `sgst_rate`, `igst_rate`, `effective_from`, `effective_to`.
20. `business_tax_settings` — Single-row (`id = 1`) GSTIN, PAN, legal name, registered state, `prices_include_gst`, `invoice_prefix`.

### Section 10: Coupons & Promotions
21. `coupons` — Percentage/flat discount, min order, max discount, global/per-customer caps, validity dates.
22. `coupon_products` & 23. `coupon_categories` — Product and category eligibility lists.

### Section 11: Customers
24. `customer_profiles` & 25. `customer_addresses` — Customer records, status (`active | inactive | blocked`), and Indian shipping/billing addresses (`pincode` 6-digit regex check).

### Sections 12 & 13: Orders, History & Invoices
26. `orders`, 27. `order_items`, 28. `order_status_history`, 29. `coupon_redemptions`.
30. `invoices`, 31. `invoice_items`, 32. `invoice_tax_breakdowns` — Full GST & address snapshots.

### Sections 14–16: Banners, Content, Settings, Notifications & Audit Logs
33. `banners` (`desktop_image_url/path`, `mobile_image_url/path`, `placement`, schedule dates).
34. `content_pages` (CMS markdown foundation).
35. `business_settings` (`id = 1`), 36. `shipping_settings` (`id = 1`), 37. `shipping_zones`.
38. `admin_notifications` (unread/read alerts), 39. `admin_activity_logs` (immutable audit trail).

---

## 3. Secure Database Functions (Section 20)

All privileged RPCs use `SECURITY DEFINER` with `SET search_path = public, pg_temp`:
- `is_super_admin()`, `is_admin()`, `has_permission(resource, action)`
- `get_my_admin_context()`
- `log_admin_activity(...)`
- `adjust_inventory(...)` (row locking, negative-stock prevention, movement insert, low/out-of-stock notification)
- `receive_purchase_order(...)` (atomic PO receipt into inventory)
- `validate_coupon_code(...)`
- `update_order_status(...)`
- `get_dashboard_summary()`
- `assign_user_role(...)`
- `update_product_pricing(...)`

---

## 4. Storage Buckets & Policies (Sections 23–24)

- `product-images` (5 MB limit, public read, `products` permission write/delete)
- `brand-assets` (2 MB limit, public read, `brands` permission write/delete)
- `category-images` (2 MB limit, public read, `categories` permission write/delete)
- `banner-images` (5 MB limit, public read, `banners` permission write/delete)
- `store-assets` (2 MB limit, public read, `settings` permission write/delete)

---

## 5. Execution & Verification Milestones

| Milestone | Status | Notes |
|---|---|---|
| SQL Prepared (`database_setup.sql` + `supabase_fix_admin_permissions.sql` + `supabase_phase2_storefront.sql`) | Done | Includes Phase 1 Admin + Phase 2 Customer Storefront tables (`wishlists`, `wishlist_items`, `carts`, `cart_items`, `product_reviews`, `newsletter_subscriptions`, `contact_inquiries`, `skin_quiz_submissions`), public/customer RLS & `SECURITY DEFINER` RPCs (`ensure_customer_profile`, `calculate_checkout_summary`, `place_customer_order`, `track_order_status`, `request_order_cancellation`, `submit_product_review`) |
| SQL Executed by Owner | Pending Manual Step | Owner runs `database_setup.sql`, `supabase_fix_admin_permissions.sql`, and `supabase_phase2_storefront.sql` in Supabase Dashboard SQL Editor |
| Super Admin Bootstrap Verified | Pending Manual Step | Owner runs Section 7 verification queries in `supabase_fix_admin_permissions.sql` |
| Application Connected | Ready (Pending Migration Run) | Admin & Customer Storefront frontends wired to Supabase tables & RPCs |


---

## Phase 3 Additions (`supabase_phase3_payments_gst_invoices.sql`)

### New Tables
- `payments` — Internal payment ledger linking `orders` & `customer_profiles` to `razorpay_order_id`, `razorpay_payment_id`, masked method metadata (`payment_method_details`), verification flags, amounts, and status (`created`, `attempted`, `paid`, `failed`, `cancelled`, `partially_refunded`, `refunded`).
- `payment_attempts` — Immutable log of each checkout attempt, Razorpay payment/error codes, and gateway payload snapshots.
- `payment_refunds` — Tracks full/partial refunds (`razorpay_refund_id`, `amount`, `status`, `reason`, `initiated_by`).
- `payment_webhook_events` — Raw webhook log with unique `event_id` idempotency guard (`received`, `processed`, `ignored_duplicate`, `failed`).

### Extended Columns & Updated RPCs
- `orders`: `razorpay_order_id`, `razorpay_payment_id`, `payment_verified_at`, `paid_amount`, `courier_name`, `tracking_number`, `tracking_url`, `dispatched_at`, `delivered_at`, `shipping_tax_amount`, `taxable_amount`.
- `order_items`: `taxable_value`, `discount_allocated`.
- `shipping_settings`: `pincode_check_enabled`, `allowed_pincodes`, `blocked_pincodes`, `default_shipping_tax_rate`.
- `business_settings`: `razorpay_enabled`, `razorpay_mode`, `auto_confirm_paid_orders`, `auto_generate_invoice_on_paid`, `email_notifications_enabled`, `sender_name`, `sender_email`.
- `business_tax_settings`: `invoice_next_sequence`, `invoice_financial_year`, `invoice_terms`, `invoice_footer_note`.
- RPCs: updated `calculate_checkout_summary` (accepting `p_delivery_pincode`, proportional coupon GST distribution, CGST/SGST vs IGST split), `place_customer_order`, `track_order_status`; added `generate_order_invoice` (with ownership/admin verification) and `update_order_shipment`.
