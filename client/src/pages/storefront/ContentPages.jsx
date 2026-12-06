import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { fetchContentPage, submitContactInquiry } from '@/services/storefrontService';

export function CmsContentPage({ slug, fallbackTitle, fallbackNotice }) {
  const pageQuery = useQuery({
    queryKey: ['content-page', slug],
    queryFn: () => fetchContentPage(slug),
  });

  const page = pageQuery.data;

  return (
    <section className="vistora-container py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="border-b border-[var(--color-sand)] pb-5">
          <Badge tone="blush">VISTORA Information</Badge>
          <h1 className="mt-3 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            {page?.title || fallbackTitle}
          </h1>
        </div>

        {pageQuery.isLoading ? (
          <StateNotice kind="loading" title="Loading page content..." />
        ) : page ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 sm:p-8">
            <div className="whitespace-pre-line text-sm leading-relaxed text-[var(--color-ink)]">
              {page.body_markdown}
            </div>
          </div>
        ) : (
          <StateNotice
            kind="info"
            title={`${fallbackTitle} is pending publication`}
            description={fallbackNotice}
          />
        )}
      </div>
    </section>
  );
}

export function ContactPage() {
  const { user, bootstrap } = useStorefront();
  const biz = bootstrap.businessSettings;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSent(false);
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete all fields.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactInquiry({
        name,
        email,
        subject,
        message,
        userId: user?.id || null,
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="vistora-container py-12 space-y-10">
      <div className="border-b border-[var(--color-sand)] pb-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
          Customer Support
        </p>
        <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
          Contact Us
        </h1>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-cream)] p-6 space-y-3 text-sm">
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Store Contact Details</h2>
            {biz?.support_email || biz?.support_phone || biz?.business_address ? (
              <div className="space-y-2 text-[var(--color-muted)]">
                {biz.support_email ? (
                  <p>
                    <strong className="text-[var(--color-ink)]">Email:</strong> {biz.support_email}
                  </p>
                ) : null}
                {biz.support_phone ? (
                  <p>
                    <strong className="text-[var(--color-ink)]">Phone:</strong> {biz.support_phone}
                  </p>
                ) : null}
                {biz.business_address ? (
                  <p>
                    <strong className="text-[var(--color-ink)]">Address:</strong>{' '}
                    {biz.business_address}
                    {biz.city ? `, ${biz.city}` : ''}
                    {biz.state ? `, ${biz.state}` : ''}
                    {biz.pincode ? ` - ${biz.pincode}` : ''}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-muted)]">
                Official store address and support details can be configured by an Administrator in
                Business Settings. Use the inquiry form to reach support anytime.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4"
          >
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Send an Inquiry</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Your Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Input
              label="Subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Order help, product query, or feedback"
            />
            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)] uppercase"
              >
                Message *
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-3 text-sm"
              />
            </div>

            {error ? <StateNotice kind="error" title={error} /> : null}
            {sent ? (
              <StateNotice
                kind="success"
                title="Inquiry received"
                description="Our team has received your message and will respond via email."
              />
            ) : null}

            <Button type="submit" variant="primary" isLoading={submitting}>
              Send Message
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
