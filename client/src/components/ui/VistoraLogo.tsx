import logoPng from '@/assets/vistora-logo.png';

interface VistoraLogoProps {
  variant?: 'wordmark' | 'artwork';
  inverted?: boolean;
  showTagline?: boolean;
}

/**
 * Displays the VISTORA identity.
 * - 'wordmark': High-contrast accessible header/footer mark paired with a subtle lotus motif.
 * - 'artwork': Renders the full official PNG artwork from ref/Vistora Beauty Elegance Logo.png.
 */
export function VistoraLogo({
  variant = 'wordmark',
  inverted = false,
  showTagline = true,
}: VistoraLogoProps) {
  if (variant === 'artwork') {
    return (
      <img
        src={logoPng}
        alt="VISTORA — Beauty, Confidence & You"
        className="h-auto max-w-[260px] object-contain"
      />
    );
  }

  return (
    <span className="inline-flex flex-col items-center leading-none select-none">
      <span
        className={`font-[var(--font-serif)] text-[1.65rem] font-medium tracking-[0.16em] uppercase sm:text-[1.9rem] ${
          inverted ? 'text-[var(--color-white)]' : 'text-[var(--color-ink)]'
        }`}
      >
        VISTORA
      </span>
      {showTagline ? (
        <span
          className={`mt-0.5 text-[10px] tracking-[0.14em] uppercase ${
            inverted ? 'text-[var(--color-blush)]' : 'text-[var(--color-rose-gold-dark)]'
          }`}
        >
          Beauty, Confidence &amp; You
        </span>
      ) : null}
    </span>
  );
}
