import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <section className="vistora-container py-20 text-center">
      <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
        404
      </p>
      <h1 className="mt-2 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
        Page Not Found
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-[var(--color-muted)]">
        The page you requested could not be found. Return to the VISTORA homepage to continue
        browsing.
      </p>
      <div className="mt-6">
        <Link to="/">
          <Button variant="primary">Return Home</Button>
        </Link>
      </div>
    </section>
  );
}
