import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ANNOUNCEMENTS = [
  'VISTORA — Multi-Brand Beauty, Skincare & Fragrance Store',
  '100% Authentic Own-Inventory Beauty Products Across India',
  'Discover Your Routine with Our Skin-Type Finder Guide',
];

export function AnnouncementBar() {
  const [index, setIndex] = useState(0);

  const prev = () => setIndex((i) => (i - 1 + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length);
  const next = () => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length);

  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="bg-[var(--color-rose-gold-dark)] text-[var(--color-white)]"
    >
      <div className="vistora-container flex min-h-[38px] items-center justify-between gap-2 py-1.5 text-center">
        <button
          type="button"
          onClick={prev}
          aria-label="Previous announcement"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-blush)] transition-colors hover:text-[var(--color-white)]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="text-[11px] font-medium tracking-[0.1em] uppercase sm:text-xs">
          {ANNOUNCEMENTS[index]}
        </p>
        <button
          type="button"
          onClick={next}
          aria-label="Next announcement"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-blush)] transition-colors hover:text-[var(--color-white)]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
