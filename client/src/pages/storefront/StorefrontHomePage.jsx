import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Brush, Droplets, Flower2, HeartHandshake, Sparkles, SprayCan, Star } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useStorefront } from '@/contexts/StorefrontContext';
import {
  fetchHomepageApprovedReviews,
  fetchStorefrontProducts,
  subscribeNewsletter,
} from '@/services/storefrontService';

const CATEGORY_ICON_BY_SLUG = {
  skincare: Droplets,
  'makeup-and-cosmetics': Sparkles,
  haircare: Flower2,
  'body-care': HeartHandshake,
  'perfumes-and-fragrances': SprayCan,
  'beauty-accessories': Brush,
};

const FALLBACK_CATEGORIES = [
  { slug: 'skincare', name: 'Skincare' },
  { slug: 'makeup-and-cosmetics', name: 'Makeup and Cosmetics' },
  { slug: 'haircare', name: 'Haircare' },
  { slug: 'body-care', name: 'Body Care' },
  { slug: 'perfumes-and-fragrances', name: 'Perfumes & Fragrances' },
  { slug: 'beauty-accessories', name: 'Beauty Accessories' },
];

export function StorefrontHomePage() {
  const { bootstrap } = useStorefront();
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const bestSellersQuery = useQuery({
    queryKey: ['storefront-home-bestsellers'],
    queryFn: () => fetchStorefrontProducts({ bestSellerOnly: true, pageSize: 5 }),
  });

  const featuredQuery = useQuery({
    queryKey: ['storefront-home-featured'],
    queryFn: () => fetchStorefrontProducts({ featuredOnly: true, pageSize: 5 }),
  });

  const reviewsQuery = useQuery({
    queryKey: ['storefront-home-reviews'],
    queryFn: () => fetchHomepageApprovedReviews(3),
  });

  const topCategories = (bootstrap.categories || []).filter((c) => !c.parent_id);
  const categoriesToDisplay = topCategories.length > 0 ? topCategories : FALLBACK_CATEGORIES;
  const heroBanner = (bootstrap.banners || []).find((b) => b.placement === 'hero');

  const handleNewsletterSubmit = async (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Please enter a valid email address.');
      setNewsletterStatus('');
      return;
    }

    setNewsletterError('');
    setSubscribing(true);
    try {
      const res = await subscribeNewsletter(trimmed);
      setNewsletterStatus(
        res.alreadySubscribed
          ? 'This email is already subscribed to VISTORA updates.'
          : 'Thank you for subscribing to VISTORA beauty releases.'
      );
      if (!res.alreadySubscribed) setEmail('');
    } catch (err) {
      setNewsletterError(err instanceof Error ? err.message : 'Unable to subscribe right now.');
    } finally {
      setSubscribing(false);
    }
  };

  const bestSellers = bestSellersQuery.data?.items || [];
  const featured = featuredQuery.data?.items || [];
  const approvedReviews = reviewsQuery.data || [];

  return (
    <div>
      {/* 1. Editorial Beauty Hero */}
      <section className="border-b border-[var(--color-sand)] bg-gradient-to-br from-[var(--color-ivory)] via-[var(--color-cream)] to-[var(--color-blush)] py-12 sm:py-16 lg:py-20">
        <div className="vistora-container grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge tone="blush">Curated Multi-Brand Beauty &bull; India</Badge>
            <h1 className="font-[var(--font-serif)] text-4xl leading-[1.02] font-medium tracking-tight text-[var(--color-ink)] sm:text-5xl lg:text-6xl">
              {heroBanner?.title || (
                <>
                  Everyday Rituals, <br />
                  <span className="italic text-[var(--color-rose-gold-dark)]">
                    Refined Radiance.
                  </span>
                </>
              )}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--color-muted)]">
              {heroBanner?.description ||
                'Discover curated skincare, cosmetics, haircare, body care, and fragrances across budget, mid-range, and luxury beauty essentials — sourced and fulfilled directly by VISTORA.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to={heroBanner?.link_destination || '/shop'}>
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

          <div className="flex items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 shadow-[var(--shadow-subtle)] lg:col-span-5">
            {heroBanner?.desktop_image_url ? (
              <img
                src={heroBanner.desktop_image_url}
                alt={heroBanner.title}
                className="aspect-[4/3] w-full rounded-[var(--radius-sm)] object-cover"
              />
            ) : (
              <div className="flex flex-col items-center space-y-4 py-4 text-center">
                <VistoraLogo variant="artwork" />
                <p className="text-xs tracking-[0.12em] text-[var(--color-taupe)] uppercase">
                  Own-Inventory Authenticity &bull; INR Pricing
                </p>
              </div>
            )}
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
            {categoriesToDisplay.slice(0, 6).map((category) => {
              const Icon = CATEGORY_ICON_BY_SLUG[category.slug] || Sparkles;
              return (
                <Link
                  key={category.slug}
                  to={`/categories/${category.slug}`}
                  className="group flex min-h-[132px] flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-4 text-center transition-colors duration-[var(--duration-fast)] hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)]"
                >
                  {category.image_url ? (
                    <img
                      src={category.image_url}
                      alt=""
                      className="h-12 w-12 rounded-full border border-[var(--color-sand)] object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)] transition-transform duration-[var(--duration-fast)] group-hover:scale-105">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="text-xs font-medium tracking-[0.04em] text-[var(--color-ink)]">
                    {category.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Best Sellers */}
      <section className="border-y border-[var(--color-sand)] bg-[var(--color-cream)] py-12 sm:py-16">
        <div className="vistora-container space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
                Most Loved
              </p>
              <h2 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
                Best Sellers
              </h2>
            </div>
            <Link
              to="/shop"
              className="text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase underline underline-offset-4"
            >
              View All Products
            </Link>
          </div>

          {bestSellersQuery.isLoading ? (
            <StateNotice kind="loading" title="Loading best sellers..." />
          ) : bestSellers.length === 0 ? (
            <StateNotice
              kind="empty"
              title="No best-selling products are published yet"
              description="Products marked as Best Sellers in the Admin Panel will appear here automatically."
              action={
                <Link to="/shop">
                  <Button variant="secondary" size="sm">
                    Browse All Products
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
              {bestSellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Featured Products */}
      <section className="py-12 sm:py-16">
        <div className="vistora-container space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
                Editor&apos;s Selection
              </p>
              <h2 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
                Featured Essentials
              </h2>
            </div>
            <Link
              to="/shop?sort=newest"
              className="text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase underline underline-offset-4"
            >
              Explore New Arrivals
            </Link>
          </div>

          {featuredQuery.isLoading ? (
            <StateNotice kind="loading" title="Loading featured essentials..." />
          ) : featured.length === 0 ? (
            <StateNotice
              kind="info"
              title="Featured products are ready to be curated"
              description="Once products are published and marked Featured in the Admin Panel, they will display here."
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Two-Panel Editorial & Newsletter */}
      <section className="border-t border-[var(--color-sand)] bg-[var(--color-ivory)] py-12 sm:py-16">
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
                <Button type="submit" variant="primary" isLoading={subscribing} className="shrink-0">
                  Subscribe
                </Button>
              </div>
              {newsletterStatus ? (
                <p role="status" className="text-xs font-medium text-[var(--color-success)]">
                  {newsletterStatus}
                </p>
              ) : null}
            </form>
          </div>
        </div>
      </section>

      {/* 6. Genuine Approved Customer Reviews */}
      {approvedReviews.length > 0 ? (
        <section className="border-t border-[var(--color-sand)] bg-[var(--color-paper)] py-12 sm:py-16">
          <div className="vistora-container space-y-8">
            <div className="text-center">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
                Genuine Feedback
              </p>
              <h2 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
                From Our Community
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {approvedReviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-6"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[var(--color-rose-gold-dark)]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" aria-hidden="true" />
                      ))}
                      <span className="sr-only">{review.rating} out of 5 stars</span>
                    </div>
                    {review.title ? (
                      <h3 className="mt-3 font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
                        {review.title}
                      </h3>
                    ) : null}
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--color-sand)] pt-3 text-xs">
                    <span className="font-medium text-[var(--color-ink)]">
                      {review.reviewer_name}
                    </span>
                    {review.is_verified_purchase ? (
                      <Badge tone="success">Verified Buyer</Badge>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
