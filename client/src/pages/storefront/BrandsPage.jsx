import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { fetchStorefrontProducts } from '@/services/storefrontService';

export function BrandsPage() {
  const { slug } = useParams();
  const { bootstrap } = useStorefront();
  const brands = bootstrap.brands || [];
  const selectedBrand = slug ? brands.find((b) => b.slug === slug) : null;

  const brandProductsQuery = useQuery({
    queryKey: ['storefront-brand-products', selectedBrand?.id],
    queryFn: () => fetchStorefrontProducts({ brandId: selectedBrand.id, pageSize: 24 }),
    enabled: Boolean(selectedBrand?.id),
  });

  if (selectedBrand) {
    const products = brandProductsQuery.data?.items || [];
    return (
      <section className="vistora-container py-12 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-sand)] pb-6">
          <div>
            <Link
              to="/brands"
              className="text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase hover:underline"
            >
              &larr; All Brands
            </Link>
            <h1 className="mt-2 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
              {selectedBrand.name}
            </h1>
            {selectedBrand.description ? (
              <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
                {selectedBrand.description}
              </p>
            ) : null}
          </div>
          {selectedBrand.logo_url ? (
            <img
              src={selectedBrand.logo_url}
              alt={selectedBrand.name}
              className="h-16 w-auto rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-2 object-contain"
            />
          ) : null}
        </div>

        {brandProductsQuery.isLoading ? (
          <StateNotice kind="loading" title={`Loading ${selectedBrand.name} products...`} />
        ) : products.length === 0 ? (
          <StateNotice
            kind="empty"
            title={`No active products for ${selectedBrand.name} yet`}
            action={
              <Link to="/shop">
                <Button variant="secondary" size="sm">
                  Shop All Brands
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="border-b border-[var(--color-sand)] pb-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
          Multi-Brand Curation
        </p>
        <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
          Partner Beauty Brands
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted)]">
          Every brand at VISTORA is stocked in our own inventory to ensure product authenticity.
        </p>
      </div>

      {brands.length === 0 ? (
        <StateNotice
          kind="empty"
          title="No active brands published yet"
          description="Brands added and activated in the Admin Panel will appear in this directory."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              to={`/brands/${brand.slug}`}
              className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 transition-colors hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)]"
            >
              <div className="space-y-3">
                {brand.logo_url ? (
                  <img
                    src={brand.logo_url}
                    alt={brand.name}
                    className="h-12 w-auto object-contain"
                  />
                ) : (
                  <span className="inline-block font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
                    {brand.name}
                  </span>
                )}
                <h2 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
                  {brand.name}
                </h2>
                {brand.description ? (
                  <p className="line-clamp-2 text-xs text-[var(--color-muted)]">
                    {brand.description}
                  </p>
                ) : null}
              </div>
              <span className="mt-4 text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase">
                Explore Brand &rarr;
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
