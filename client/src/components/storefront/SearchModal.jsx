import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useStorefront } from '@/contexts/StorefrontContext';

export function SearchModal() {
  const navigate = useNavigate();
  const { isSearchOpen, setSearchOpen, bootstrap } = useStorefront();
  const [term, setTerm] = useState('');

  useEffect(() => {
    if (!isSearchOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchOpen, setSearchOpen]);

  if (!isSearchOpen) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = term.trim();
    setSearchOpen(false);
    navigate(cleaned ? `/shop?q=${encodeURIComponent(cleaned)}` : '/shop');
  };

  const topCategories = (bootstrap.categories || []).filter((c) => !c.parent_id).slice(0, 6);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search beauty catalog"
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24"
    >
      <div
        className="fixed inset-0 bg-[var(--color-ink)]/45"
        onClick={() => setSearchOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-6 shadow-[var(--shadow-modal)]">
        <div className="flex items-center justify-between pb-4">
          <h2 className="font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
            Search VISTORA
          </h2>
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] hover:bg-[var(--color-cream)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="vistora-search-input" className="sr-only">
            Search skincare, makeup, haircare, fragrances
          </label>
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-taupe)]"
              aria-hidden="true"
            />
            <input
              id="vistora-search-input"
              type="search"
              autoFocus
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search serums, lipsticks, cleansers, SKU..."
              className="min-h-[46px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] py-2.5 pr-4 pl-10 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-taupe)]"
            />
          </div>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>

        {topCategories.length > 0 ? (
          <div className="mt-5 border-t border-[var(--color-sand)] pt-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--color-taupe)] uppercase">
              Browse Departments
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {topCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/categories/${cat.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="rounded-[var(--radius-full)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3.5 py-1.5 text-xs text-[var(--color-ink)] transition-colors hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-blush)]"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
