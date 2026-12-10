import { ContactForm } from '@/components/ContactForm';
import { GREEN_PHASE_URL } from '@/components/DeveloperCredit';

export const POLICY_LINK_CLASS =
  'underline decoration-still-white/[0.24] underline-offset-4 transition-colors duration-300 hover:text-still-white/[0.88]';

// Contact section body for the privacy and terms pages. The form appears only when a
// Turnstile site key is set at build time. Until then the section points to the
// contact form on greenphase.dev, so a deploy before setup never shows a broken form.
export function PolicyContact({ topic }: { topic: string }) {
  // Trimmed because a value pasted into Vercel with a trailing space makes Turnstile
  // refuse to render (seen in production on 2026-12-02).
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

  return (
    <>
      <p>
        Exhale is developed by{' '}
        <a href={GREEN_PHASE_URL} className={POLICY_LINK_CLASS}>
          Green Phase Software LLC
        </a>
        .
      </p>
      {siteKey ? (
        <>
          <p className="mt-3">{topic}, send a message below.</p>
          <ContactForm siteKey={siteKey} />
        </>
      ) : (
        <p className="mt-3">
          {topic}, use the contact form at{' '}
          <a href={`${GREEN_PHASE_URL}/#contact`} className={POLICY_LINK_CLASS}>
            greenphase.dev
          </a>
          .
        </p>
      )}
    </>
  );
}
