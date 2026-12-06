import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface PlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
}

export function PlaceholderPage({ title, phase, description }: PlaceholderPageProps) {
  return (
    <section className="vistora-container py-14">
      <div className="mx-auto max-w-2xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 text-center shadow-[var(--shadow-subtle)]">
        <Badge tone="blush">{phase}</Badge>
        <h1 className="mt-4 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">{description}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/">
            <Button variant="primary">Back to Storefront</Button>
          </Link>
          <Link to="/system-status">
            <Button variant="secondary">View System Health</Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
