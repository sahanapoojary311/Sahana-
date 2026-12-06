import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Flower2, HeartHandshake, Sparkles, SprayCan, Brush } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { VistoraLogo } from '@/components/ui/VistoraLogo';

const CONFIRMED_CATEGORIES = [
  { slug: 'skincare', name: 'Skincare', Icon: Droplets },
  { slug: 'makeup-and-cosmetics', name: 'Makeup & Cosmetics', Icon: Sparkles },
  { slug: 'haircare', name: 'Haircare', Icon: Flower2 },
  { slug: 'body-care', name: 'Body Care', Icon: HeartHandshake },
  { slug: 'perfumes-and-fragrances', name: 'Perfumes & Fragrances', Icon: SprayCan },
  { slug: 'beauty-accessories', name: 'Beauty Accessories', Icon: Brush },
];

export function HomePage() {
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

  const handleNewsletterSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Please enter a valid email address.');
      setNewsletterSubmitted(false);
      return;
    }
    setNewsletterError('');
    setNewsletterSubmitted(true);
  };

  return (
    <div>
      {/* 1. Editorial Beauty Hero */}
      <section className="border-b border-[var(--color-sand)] bg-gradient-to-br from-[var(--color-ivory)] via-[var(--color-cream)] to-[var(--color-blush)] py-12 sm:py-16 lg:py-20">
        <div className="vistora-container grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge tone="blush">Curated Multi-Brand Beauty &bull; India</Badge>
            <h1 className="font-[var(--font-serif)] text-4xl leading-[1.02] font-medium tracking-tight text-[var(--color-ink)] sm:text-5xl lg:text-6xl">
              Everyday Rituals, <br />
              <span className="italic text-[var(--color-rose-gold-dark)]">Refined Radiance.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--color-muted)]">
              Discover curated skincare, cosmetics, haircare, body care, and fragrances across
              budget, mid-range, and luxury beauty essentials — sourced and fulfilled directly by
              VISTORA.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/shop">
                <Button variant="primary" size="lg">
                  Explore Collection
                </Button>
              </Link>
              <Link to="/skin-quiz">
                <Button variant="secondary" size="lg">
                  Take Skin-Type Quiz
                </Button>
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 shadow-[var(--shadow-subtle)] lg:col-span-5">
            <div className="flex flex-col items-center space-y-4 text-center">
              <VistoraLogo variant="artwork" />
              <p className="text-xs tracking-[0.12em] text-[var(--color-taupe)] uppercase">
                Own-Inventory Authenticity &bull; INR Pricing
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="py-12 sm:py-16">
        <div className="vistora-container">
          <div className="mb-8 flex flex-col items-center text-center">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
              Curated Departments
            </p>
            <h2 className="mt-2 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)] sm:text-4xl">
              Shop by Category
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {CONFIRMED_CATEGORIES.map(({ slug, name, Icon }) => (
              <Link
                key={slug}
                to={`/categories/${slug}`}
                className="group flex min-h-[132px] flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-4 text-center transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)]"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)] transition-transform duration-[var(--duration-fast)] group-hover:scale-105">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-medium tracking-[0.04em] text-[var(--color-ink)]">
                  {name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Best Sellers & Featured (Empty state until Phase 2 Admin Catalog seeding) */}
      <section className="border-y border-[var(--color-sand)] bg-[var(--color-cream)] py-12 sm:py-16">
        <div className="vistora-container space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
                Catalogue Foundation
              </p>
              <h2 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
                Best Sellers &amp; Featured Essentials
              </h2>
            </div>
            <Link
              to="/shop"
              className="text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase underline underline-offset-4"
            >
              View All Products
            </Link>
          </div>

          <StateNotice
            kind="info"
            title="Product catalogue will appear here after Phase 2 Admin seeding"
            description="Per VISTORA's no-fabrication policy, placeholder products and synthetic reviews are omitted. Configure products in the Admin Panel once Phase 2 is built."
            action={
              <Link to="/admin">
                <Button variant="secondary" size="sm">
                  Open Admin Portal
                </Button>
              </Link>
            }
          />
        </div>
      </section>

      {/* 4. Editorial Promotional Split */}
      <section className="py-12 sm:py-16">
        <div className="vistora-container grid gap-6 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[var(--radius-md)] bg-[var(--color-rose-gold-dark)] p-8 text-[var(--color-white)] sm:p-10">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-blush)] uppercase">
                Personalized Beauty Guidance
              </p>
              <h2 className="font-[var(--font-serif)] text-3xl font-medium text-[var(--color-white)]">
                Find Your Skin Profile
              </h2>
              <p className="text-sm leading-relaxed text-[var(--color-blush)]">
                Answer a short non-medical beauty questionnaire on oiliness, dryness, sensitivity,
                and preferences to discover tailored skincare routines.
              </p>
            </div>
            <div className="mt-6">
              <Link to="/skin-quiz">
                <Button
                  variant="secondary"
                  className="border-[var(--color-white)] bg-[var(--color-white)] text-[var(--color-rose-gold-dark)] hover:bg-[var(--color-blush)]"
                >
                  Start Skin-Type Quiz
                </Button>
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-beige)] p-8 sm:p-10">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
                VISTORA Journal &amp; Releases
              </p>
              <h2 className="font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
                Stay Updated on New Arrivals
              </h2>
              <p className="text-sm leading-relaxed text-[var(--color-muted)]">
                Receive curated beauty launches and seasonal offers. Read our{' '}
                <Link
                  to="/privacy-policy"
                  className="font-medium text-[var(--color-ink)] underline underline-offset-2"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
            <form onSubmit={handleNewsletterSubmit} noValidate className="mt-6 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={newsletterError}
                    required
                  />
                </div>
                <Button type="submit" variant="primary" className="shrink-0">
                  Subscribe
                </Button>
              </div>
              {newsletterSubmitted ? (
                <p role="status" className="text-xs font-medium text-[var(--color-success)]">
                  Validation passed. Live newsletter persistence will connect in Phase 3.
                </p>
              ) : null}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
