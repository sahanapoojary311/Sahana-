import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Filter, X } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { fetchStorefrontProducts } from '@/services/storefrontService';

const SKIN_TYPE_OPTIONS = ['oily', 'dry', 'combination', 'sensitive', 'normal', 'acne-prone'];

export function ShopPage() {
  const { slug: categoryParamSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { bootstrap } = useStorefront();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('q') || '';
  const brandSlug = searchParams.get('brand') || '';
  const skinType = searchParams.get('skin') || '';
  const sort = searchParams.get('sort') || 'featured';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const inStockOnly = searchParams.get('inStock') === '1';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const categories = useMemo(() => bootstrap.categories || [], [bootstrap.categories]);
  const brands = useMemo(() => bootstrap.brands || [], [bootstrap.brands]);

  const activeCategory = useMemo(() => {
    const targetSlug = categoryParamSlug || searchParams.get('category') || '';
    if (!targetSlug) return null;
    return categories.find((c) => c.slug === targetSlug) || null;
  }, [categoryParamSlug, searchParams, categories]);

  const activeBrand = useMemo(() => {
    if (!brandSlug) return null;
    return brands.find((b) => b.slug === brandSlug) || null;
  }, [brandSlug, brands]);

  const topCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);

  const subcategories = useMemo(() => {
    if (!activeCategory) return [];
    const parentId = activeCategory.parent_id || activeCategory.id;
    return categories.filter((c) => c.parent_id === parentId);
  }, [activeCategory, categories]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === false || value === null || value === undefined) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams({});
  };

  const productsQuery = useQuery({
    queryKey: [
      'storefront-shop',
      search,
      activeCategory?.id || '',
      activeBrand?.id || '',
      skinType,
      minPrice,
      maxPrice,
      inStockOnly,
      sort,
      page,
    ],
    queryFn: () =>
      fetchStorefrontProducts({
        search,
        categoryId: activeCategory && !activeCategory.parent_id ? activeCategory.id : '',
        subcategoryId: activeCategory && activeCategory.parent_id ? activeCategory.id : '',
        brandId: activeBrand?.id || '',
        skinType,
        minPrice,
        maxPrice,
        inStockOnly,
        sort,
        page,
        pageSize: 16,
      }),
  });

  const items = productsQuery.data?.items || [];
  const total = productsQuery.data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / 16));

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase">
          Search
        </h2>
        <input
          type="search"
          value={search}
          onChange={(e) => updateParam('q', e.target.value)}
          placeholder="Name, SKU, keyword..."
          aria-label="Filter products by keyword"
          className="mt-2 min-h-[42px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm"
        />
      </div>

      <div>
        <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase">
          Categories
        </h2>
        <ul className="mt-2 space-y-1.5 text-sm">
          <li>
            <button
              type="button"
              onClick={() => updateParam('category', '')}
              className={`text-left ${
                !activeCategory
                  ? 'font-semibold text-[var(--color-rose-gold-dark)]'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              All Departments
            </button>
          </li>
          {topCategories.map((cat) => (
            <li key={cat.id}>
              <button
                type="button"
                onClick={() => updateParam('category', cat.slug)}
                className={`text-left ${
                  activeCategory?.id === cat.id
                    ? 'font-semibold text-[var(--color-rose-gold-dark)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {cat.name}
              </button>
            </li>
          ))}
        </ul>

        {subcategories.length > 0 ? (
          <div className="mt-3 border-l border-[var(--color-sand)] pl-3">
            <p className="text-[11px] font-medium text-[var(--color-taupe)] uppercase">
              Subcategories
            </p>
            <ul className="mt-1.5 space-y-1 text-xs">
              {subcategories.map((sub) => (
                <li key={sub.id}>
                  <button
                    type="button"
                    onClick={() => updateParam('category', sub.slug)}
                    className={`text-left ${
                      activeCategory?.id === sub.id
                        ? 'font-semibold text-[var(--color-rose-gold-dark)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {sub.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {brands.length > 0 ? (
        <div>
          <label
            htmlFor="filter-brand"
            className="block font-[var(--font-sans)] text-xs font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase"
          >
            Brand
          </label>
          <select
            id="filter-brand"
            value={brandSlug}
            onChange={(e) => updateParam('brand', e.target.value)}
            className="mt-2 min-h-[42px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm"
          >
            <option value="">All Brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.slug}>
                {brand.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div>
        <label
          htmlFor="filter-skin"
          className="block font-[var(--font-sans)] text-xs font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase"
        >
          Skin Type
        </label>
        <select
          id="filter-skin"
          value={skinType}
          onChange={(e) => updateParam('skin', e.target.value)}
          className="mt-2 min-h-[42px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm capitalize"
        >
          <option value="">All Skin Types</option>
          {SKIN_TYPE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <div>
        <h2 className="font-[var(--font-sans)] text-xs font-semibold tracking-[0.1em] text-[var(--color-ink)] uppercase">
          Price Range (INR)
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            aria-label="Minimum price"
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-2.5 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            aria-label="Maximum price"
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-2.5 text-sm"
          />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => updateParam('inStock', e.target.checked ? '1' : '')}
          className="h-4 w-4 accent-[var(--color-rose-gold-dark)]"
        />
        <span>In Stock Only</span>
      </label>

      <Button variant="secondary" size="sm" onClick={clearAllFilters} className="w-full">
        Reset Filters
      </Button>
    </div>
  );

  return (
    <section className="vistora-container py-10 sm:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-sand)] pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            VISTORA Catalogue
          </p>
          <h1 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)] sm:text-4xl">
            {activeCategory?.name || activeBrand?.name || 'Shop All Beauty'}
          </h1>
          {activeCategory?.description ? (
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--color-muted)]">
              {activeCategory.description}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden"
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
          </Button>

          <label htmlFor="shop-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="shop-sort"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="min-h-[42px] rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm text-[var(--color-ink)]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Customer Rating</option>
          </select>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{FilterPanel}</aside>

        <div className="lg:col-span-9">
          {productsQuery.isLoading ? (
            <StateNotice kind="loading" title="Loading beauty products..." />
          ) : productsQuery.isError ? (
            <StateNotice
              kind="error"
              title="Unable to load products"
              description={
                productsQuery.error instanceof Error
                  ? productsQuery.error.message
                  : 'Check Supabase database configuration.'
              }
            />
          ) : items.length === 0 ? (
            <StateNotice
              kind="empty"
              title="No matching products found"
              description="Try clearing your search or filters, or publish products in the Admin Panel."
              action={
                <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <>
              <p className="mb-4 text-xs text-[var(--color-muted)]">
                Showing {items.length} of {total} products
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 xl:grid-cols-4">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 ? (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-[var(--color-muted)]">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => updateParam('page', page + 1)}
                  >
                    Next
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Product filters" className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-ink)]/40"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-[var(--color-ivory)] p-6 shadow-[var(--shadow-drawer)]">
            <div className="mb-5 flex items-center justify-between border-b border-[var(--color-sand)] pb-3">
              <span className="font-[var(--font-serif)] text-xl font-medium">Filters</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      ) : null}
    </section>
  );
}
