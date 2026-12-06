import { Outlet } from 'react-router-dom';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { SearchModal } from '@/components/storefront/SearchModal';
import { useStorefront } from '@/contexts/StorefrontContext';
import { AnnouncementBar } from './AnnouncementBar';
import { StorefrontFooter } from './StorefrontFooter';
import { StorefrontHeader } from './StorefrontHeader';

export function StorefrontLayout() {
  const { toastMessage, setToastMessage } = useStorefront();

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-ivory)] text-[var(--color-ink)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <AnnouncementBar />
      <StorefrontHeader />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <StorefrontFooter />
      <CartDrawer />
      <SearchModal />

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ink)] px-4 py-3 text-xs font-medium text-[var(--color-white)] shadow-[var(--shadow-drawer)]"
        >
          <span>{toastMessage.message}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-[var(--color-blush)] hover:text-[var(--color-white)]"
          >
            &times;
          </button>
        </div>
      ) : null}
    </div>
  );
}
