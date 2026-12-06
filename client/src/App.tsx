import { Suspense, lazy } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { StorefrontProvider } from '@/contexts/StorefrontContext';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { SystemStatusPage } from '@/pages/SystemStatusPage';
import { AccountPage } from '@/pages/storefront/AccountPage';
import { BrandsPage } from '@/pages/storefront/BrandsPage';
import { CartPage } from '@/pages/storefront/CartPage';
import { CheckoutPage } from '@/pages/storefront/CheckoutPage';
import { CmsContentPage, ContactPage } from '@/pages/storefront/ContentPages';
import { CustomerAuthPage } from '@/pages/storefront/CustomerAuthPage';
import { MyOrdersPage } from '@/pages/storefront/MyOrdersPage';
import { OrderTrackingPage } from '@/pages/storefront/OrderTrackingPage';
import { ProductDetailPage } from '@/pages/storefront/ProductDetailPage';
import { ShopPage } from '@/pages/storefront/ShopPage';
import { SkinQuizPage } from '@/pages/storefront/SkinQuizPage';
import { StorefrontHomePage } from '@/pages/storefront/StorefrontHomePage';
import { WishlistPage } from '@/pages/storefront/WishlistPage';

const AdminRoutes = lazy(() =>
  import('@/routes/AdminRoutes').then((m) => ({ default: m.AdminRoutes }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StorefrontProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/admin/*"
              element={
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] text-sm text-[var(--color-muted)]">
                      Loading VISTORA Admin Panel...
                    </div>
                  }
                >
                  <AdminRoutes />
                </Suspense>
              }
            />
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<StorefrontHomePage />} />
              <Route path="/system-status" element={<SystemStatusPage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/categories" element={<ShopPage />} />
              <Route path="/categories/:slug" element={<ShopPage />} />
              <Route path="/brands" element={<BrandsPage />} />
              <Route path="/brands/:slug" element={<BrandsPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/login" element={<CustomerAuthPage initialMode="login" />} />
              <Route path="/register" element={<CustomerAuthPage initialMode="register" />} />
              <Route path="/forgot-password" element={<CustomerAuthPage initialMode="forgot" />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/orders" element={<MyOrdersPage />} />
              <Route path="/orders/track" element={<OrderTrackingPage />} />
              <Route path="/skin-quiz" element={<SkinQuizPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route
                path="/about"
                element={
                  <CmsContentPage
                    slug="about-us"
                    fallbackTitle="About VISTORA"
                    fallbackNotice="The About Us story has not been published yet in Content Pages."
                  />
                }
              />
              <Route
                path="/faqs"
                element={
                  <CmsContentPage
                    slug="faqs"
                    fallbackTitle="Frequently Asked Questions"
                    fallbackNotice="FAQs will appear here once published in the Admin Content Pages module."
                  />
                }
              />
              <Route
                path="/privacy-policy"
                element={
                  <CmsContentPage
                    slug="privacy-policy"
                    fallbackTitle="Privacy Policy"
                    fallbackNotice="The official Privacy Policy is pending legal approval and publication by the store owner."
                  />
                }
              />
              <Route
                path="/terms"
                element={
                  <CmsContentPage
                    slug="terms-and-conditions"
                    fallbackTitle="Terms & Conditions"
                    fallbackNotice="The official Terms & Conditions are pending legal approval and publication by the store owner."
                  />
                }
              />
              <Route
                path="/return-refund-policy"
                element={
                  <CmsContentPage
                    slug="return-and-refund-policy"
                    fallbackTitle="Return & Refund Policy"
                    fallbackNotice="The official Return & Refund Policy (including beauty hygiene rules and return window) is pending owner approval."
                  />
                }
              />
              <Route
                path="/staff/*"
                element={
                  <PlaceholderPage
                    title="Staff Portal"
                    phase="Phase 4 — Staff Panel & RBAC"
                    description="Role-based staff workspace enforcing backend and database permissions."
                  />
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StorefrontProvider>
    </QueryClientProvider>
  );
}

export default App;
