export const GREEN_PHASE_URL = 'https://greenphase.dev';

const CREDIT_LINK_CLASS =
  'underline decoration-still-white/[0.24] underline-offset-4 transition-colors duration-300 hover:text-still-white/[0.88]';

// Quiet company credit for the bottom of Privacy, Terms, Practice (where Sign In lives),
// and Account. Kept off the home and session screens so nothing competes with breathing.
// Sets its own case and tracking because PolicyFooter's uppercase label styles cascade.
export function DeveloperCredit({ className = '' }: { className?: string }) {
  return (
    <p
      className={`text-xs font-light normal-case leading-relaxed tracking-[0.04em] text-still-white/[0.58] ${className}`}
    >
      Developed by{' '}
      <a href={GREEN_PHASE_URL} className={CREDIT_LINK_CLASS}>
        Green Phase Software LLC
      </a>
    </p>
  );
}
