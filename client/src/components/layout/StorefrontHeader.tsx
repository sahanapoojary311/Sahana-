import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useStorefront } from '@/contexts/StorefrontContext';
import { useUiStore } from '@/stores/uiStore';

const NAV_LINKS = [
  { to: '/shop', label: 'Shop All' },
  { to: '/categories/skincare', label: 'Skincare' },
  { to: '/categories/makeup-and-cosmetics', label: 'Makeup' },
  { to: '/categories/haircare', label: 'Haircare' },
  { to: '/categories/body-care', label: 'Body Care' },
  { to: '/categories/perfumes-and-fragrances', label: 'Fragrances' },
  { to: '/brands', label: 'Brands' },
];

export function StorefrontHeader() {
  const { isMobileMenuOpen, setMobileMenuOpen } = useUiStore();
  const { user, cartCount, wishlistItems, setCartDrawerOpen, setSearchOpen } = useStorefront();

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen, setMobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-sand)] bg-[var(--color-ivory)]/95 backdrop-blur-[2px]">
      <div className="vistora-container flex min-h-[72px] items-center justify-between gap-4">
        {/* Left: Mobile menu button + Desktop primary categories */}
        <div className="flex flex-1 items-center">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <nav aria-label="Primary categories" className="hidden lg:flex lg:items-center lg:gap-5">
            {NAV_LINKS.slice(0, 5).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-[11px] font-medium tracking-[0.09em] whitespace-nowrap uppercase transition-colors ${
                    isActive
                      ? 'text-[var(--color-rose-gold-dark)] underline underline-offset-4'
                      : 'text-[var(--color-ink)] hover:text-[var(--color-rose-gold-dark)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Center: Brand Wordmark */}
        <Link to="/" aria-label="VISTORA Home" className="shrink-0 py-1">
          <VistoraLogo variant="wordmark" />
        </Link>

        {/* Right: Secondary links + utility icon actions */}
        <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
          <nav
            aria-label="Additional catalog links"
            className="mr-3 hidden xl:flex xl:items-center xl:gap-5"
          >
            {NAV_LINKS.slice(5).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-[11px] font-medium tracking-[0.09em] whitespace-nowrap uppercase transition-colors ${
                    isActive
                      ? 'text-[var(--color-rose-gold-dark)] underline underline-offset-4'
                      : 'text-[var(--color-ink)] hover:text-[var(--color-rose-gold-dark)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] transition-colors hover:bg-[var(--color-cream)]"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <Link
            to={user ? '/account' : '/login'}
            aria-label={user ? 'My account' : 'Sign in or register'}
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] transition-colors hover:bg-[var(--color-cream)] sm:inline-flex"
          >
            <User className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>
          <Link
            to="/wishlist"
            aria-label={`Wishlist (${wishlistItems.length} items)`}
            className="relative hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] transition-colors hover:bg-[var(--color-cream)] sm:inline-flex"
          >
            <Heart className="h-[18px] w-[18px]" aria-hidden="true" />
            {wishlistItems.length > 0 ? (
              <span className="absolute top-1.5 right-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-rose-gold)] px-1 text-[10px] font-semibold text-[var(--color-white)]">
                {wishlistItems.length}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label={`Shopping bag (${cartCount} items)`}
            className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] transition-colors hover:bg-[var(--color-cream)]"
          >
            <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
            {cartCount > 0 ? (
              <span className="absolute top-1.5 right-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-rose-gold-dark)] px-1 text-[10px] font-semibold text-[var(--color-white)]">
                {cartCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-[var(--color-ink)]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-[var(--color-ivory)] p-6 shadow-[var(--shadow-drawer)]">
            <div className="flex items-center justify-between border-b border-[var(--color-sand)] pb-4">
              <VistoraLogo variant="wordmark" showTagline={false} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile categories" className="mt-6 flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center border-b border-[var(--color-cream)] text-sm font-medium tracking-[0.06em] text-[var(--color-ink)] uppercase"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/skin-quiz"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center border-b border-[var(--color-cream)] text-sm font-medium tracking-[0.06em] text-[var(--color-rose-gold-dark)] uppercase"
              >
                Skin-Type Finder Quiz
              </Link>
            </nav>
            <div className="mt-auto flex flex-col gap-2 border-t border-[var(--color-sand)] pt-4 text-sm">
              <Link
                to={user ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center gap-2 text-[var(--color-ink)]"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{user ? 'My Account' : 'Sign In / Register'}</span>
              </Link>
              <Link
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center gap-2 text-[var(--color-ink)]"
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
                <span>Wishlist ({wishlistItems.length})</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
