import { Link } from 'react-router-dom';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useStorefront } from '@/contexts/StorefrontContext';

export function StorefrontFooter() {
  const year = new Date().getFullYear();
  const { bootstrap } = useStorefront();
  const biz = bootstrap.businessSettings;

  return (
    <footer className="bg-[var(--color-rose-gold-dark)] text-[var(--color-ivory)]">
      <div className="vistora-container py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <VistoraLogo variant="wordmark" inverted showTagline />
            <p className="max-w-xs text-sm leading-relaxed text-[var(--color-blush)]">
              Curated multi-brand skincare, makeup, haircare, body care, fragrances, and beauty
              essentials tailored for India.
            </p>
            {biz?.support_email || biz?.support_phone ? (
              <div className="space-y-1 text-xs text-[var(--color-blush)]">
                {biz.support_email ? <p>Email: {biz.support_email}</p> : null}
                {biz.support_phone ? <p>Phone: {biz.support_phone}</p> : null}
              </div>
            ) : null}
          </div>

          <div>
            <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.12em] text-[var(--color-white)] uppercase">
              Shop
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-blush)]">
              <li>
                <Link to="/shop" className="hover:text-[var(--color-white)]">
                  Shop All
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-[var(--color-white)]">
                  Categories
                </Link>
              </li>
              <li>
                <Link to="/brands" className="hover:text-[var(--color-white)]">
                  Brands
                </Link>
              </li>
              <li>
                <Link to="/skin-quiz" className="hover:text-[var(--color-white)]">
                  Skin-Type Finder Quiz
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.12em] text-[var(--color-white)] uppercase">
              Customer Care
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-blush)]">
              <li>
                <Link to="/orders" className="hover:text-[var(--color-white)]">
                  My Orders
                </Link>
              </li>
              <li>
                <Link to="/orders/track" className="hover:text-[var(--color-white)]">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/faqs" className="hover:text-[var(--color-white)]">
                  FAQs
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[var(--color-white)]">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/return-refund-policy" className="hover:text-[var(--color-white)]">
                  Return &amp; Refund Policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.12em] text-[var(--color-white)] uppercase">
              Company &amp; Portals
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-blush)]">
              <li>
                <Link to="/about" className="hover:text-[var(--color-white)]">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-[var(--color-white)]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[var(--color-white)]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[var(--color-white)]">
                  Admin Portal
                </Link>
              </li>
              <li>
                <Link to="/staff" className="hover:text-[var(--color-white)]">
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--color-white)]/15 bg-[#5c2c33]">
        <div className="vistora-container flex flex-col items-center justify-between gap-3 py-4 text-xs text-[var(--color-blush)] sm:flex-row">
          <p>&copy; {year} VISTORA. All rights reserved. Currency: INR (₹).</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/system-status" className="hover:text-[var(--color-white)]">
              System Health
            </Link>
            <span>UPI &bull; Cards &bull; Net Banking &bull; Wallets</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
