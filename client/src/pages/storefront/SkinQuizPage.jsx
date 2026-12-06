import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { submitSkinQuizAndGetRecommendations } from '@/services/storefrontService';

const CONCERNS = [
  'Hydration & Dryness',
  'Oil Control & Pores',
  'Dullness & Uneven Tone',
  'Blemishes & Breakouts',
  'Redness & Sensitivity',
  'Sun Protection',
];

export function SkinQuizPage() {
  const { user } = useStorefront();
  const [oiliness, setOiliness] = useState('balanced');
  const [dryness, setDryness] = useState('occasional');
  const [sensitivity, setSensitivity] = useState('low');
  const [selectedConcerns, setSelectedConcerns] = useState(['Hydration & Dryness']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const toggleConcern = (concern) => {
    setSelectedConcerns((prev) =>
      prev.includes(concern) ? prev.filter((c) => c !== concern) : [...prev, concern]
    );
  };

  const computeSkinType = () => {
    if (sensitivity === 'high') return 'sensitive';
    if (oiliness === 'high' && dryness === 'rarely') return 'oily';
    if (oiliness === 'high' && dryness !== 'rarely') return 'combination';
    if (dryness === 'often' && oiliness === 'low') return 'dry';
    return 'normal';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    const detectedSkinType = computeSkinType();
    try {
      const recommendations = await submitSkinQuizAndGetRecommendations({
        answers: { oiliness, dryness, sensitivity },
        detectedSkinType,
        concerns: selectedConcerns,
        userId: user?.id || null,
      });
      setResult({ detectedSkinType, concerns: selectedConcerns, recommendations });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recommendations.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="vistora-container py-12 space-y-10">
      <div className="mx-auto max-w-3xl space-y-4 text-center">
        <Badge tone="blush">Personalized Beauty Guidance</Badge>
        <h1 className="font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)] sm:text-5xl">
          Skin-Type Finder Quiz
        </h1>
        <p className="text-sm leading-relaxed text-[var(--color-muted)]">
          Answer a few quick questions about how your skin feels throughout the day to discover
          compatible beauty essentials. This quiz provides general cosmetic guidance, not medical or
          dermatological diagnosis.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-3xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 sm:p-8 space-y-7"
      >
        <div className="space-y-2.5">
          <label className="block text-sm font-medium text-[var(--color-ink)]">
            1. How oily or shiny does your T-zone feel by midday?
          </label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              { id: 'low', label: 'Rarely shiny' },
              { id: 'balanced', label: 'Balanced / slight shine' },
              { id: 'high', label: 'Noticeably oily' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOiliness(opt.id)}
                className={`min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium transition-colors ${
                  oiliness === opt.id
                    ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)] text-[var(--color-ink)]'
                    : 'border-[var(--color-sand)] bg-[var(--color-ivory)] text-[var(--color-muted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm font-medium text-[var(--color-ink)]">
            2. How often does your skin feel tight, flaky, or dry after cleansing?
          </label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              { id: 'rarely', label: 'Rarely / never' },
              { id: 'occasional', label: 'Occasionally (cheeks)' },
              { id: 'often', label: 'Often tight or flaky' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDryness(opt.id)}
                className={`min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium transition-colors ${
                  dryness === opt.id
                    ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)] text-[var(--color-ink)]'
                    : 'border-[var(--color-sand)] bg-[var(--color-ivory)] text-[var(--color-muted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm font-medium text-[var(--color-ink)]">
            3. How easily does your skin react to new fragrances or active ingredients?
          </label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              { id: 'low', label: 'Rarely reacts' },
              { id: 'moderate', label: 'Mild sensitivity' },
              { id: 'high', label: 'Easily irritated / reactive' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSensitivity(opt.id)}
                className={`min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-xs font-medium transition-colors ${
                  sensitivity === opt.id
                    ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)] text-[var(--color-ink)]'
                    : 'border-[var(--color-sand)] bg-[var(--color-ivory)] text-[var(--color-muted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm font-medium text-[var(--color-ink)]">
            4. Select your primary beauty goals
          </label>
          <div className="flex flex-wrap gap-2">
            {CONCERNS.map((concern) => {
              const active = selectedConcerns.includes(concern);
              return (
                <button
                  key={concern}
                  type="button"
                  onClick={() => toggleConcern(concern)}
                  className={`min-h-[40px] rounded-[var(--radius-full)] border px-4 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-rose-gold-dark)] text-[var(--color-white)]'
                      : 'border-[var(--color-sand)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                  }`}
                >
                  {concern}
                </button>
              );
            })}
          </div>
        </div>

        {error ? <StateNotice kind="error" title={error} /> : null}

        <Button type="submit" variant="primary" size="lg" isLoading={loading} className="w-full">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Reveal My Skin Profile &amp; Recommendations</span>
        </Button>
      </form>

      {result ? (
        <div className="mx-auto max-w-5xl space-y-6 border-t border-[var(--color-sand)] pt-10">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-blush-deep)] bg-[var(--color-blush)]/45 p-6 text-center">
            <p className="text-xs font-semibold tracking-[0.12em] text-[var(--color-rose-gold-dark)] uppercase">
              Your Suggested Profile
            </p>
            <h2 className="mt-1 font-[var(--font-serif)] text-3xl font-medium capitalize text-[var(--color-ink)]">
              {result.detectedSkinType} Skin
            </h2>
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Focus areas: {result.concerns.length > 0 ? result.concerns.join(', ') : 'Everyday Balance'}
            </p>
          </div>

          {result.recommendations.length === 0 ? (
            <StateNotice
              kind="info"
              title="No active catalog matches yet"
              description="Once products with skin-type tags are published in the Admin Panel, tailored picks will appear here."
              action={
                <Link to="/shop">
                  <Button variant="secondary" size="sm">
                    Browse Shop
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {result.recommendations.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
