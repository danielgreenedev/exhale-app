'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  CONTACT_FIELDS,
  CONTACT_LIMITS,
  hasContactErrors,
  readContactMessage,
  validateContactMessage,
  type ContactErrors,
  type ContactField,
  type ContactMessage,
} from '@/lib/contact';

const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string | null | undefined;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScript: Promise<TurnstileApi> | null = null;

// Turnstile loads only once someone starts filling in the form, so reading the policy
// pages never loads a Cloudflare script.
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScript) {
    turnstileScript = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      const fail = (reason: string) => {
        script.remove();
        turnstileScript = null;
        reject(new Error(reason));
      };
      script.onload = () => {
        if (window.turnstile) resolve(window.turnstile);
        else fail('Turnstile did not start');
      };
      script.onerror = () => fail('Turnstile failed to load');
      document.head.appendChild(script);
    });
  }
  return turnstileScript;
}

type SendState = 'idle' | 'sending' | 'sent' | 'error';

const EMPTY_MESSAGE: ContactMessage = { firstName: '', lastName: '', email: '', message: '' };

const INPUT_CLASS =
  'w-full min-h-12 rounded-2xl border bg-transparent px-4 py-3 text-base font-light text-still-white/[0.86] placeholder:text-still-white/[0.35] focus:outline-none transition-colors duration-300';

function inputClass(invalid: boolean): string {
  return `${INPUT_CLASS} ${invalid ? 'border-still-white/[0.52]' : 'border-still-white/[0.18] focus:border-still-white/[0.40]'}`;
}

export function ContactForm({ siteKey }: { siteKey: string }) {
  const id = useId();
  const [values, setValues] = useState<ContactMessage>(EMPTY_MESSAGE);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [sendState, setSendState] = useState<SendState>('idle');
  const [notice, setNotice] = useState('');
  const [needsInteraction, setNeedsInteraction] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const checkStartedRef = useRef(false);
  const pendingMessageRef = useRef<ContactMessage | null>(null);

  useEffect(() => () => {
    const widgetId = widgetIdRef.current;
    if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
  }, []);

  const fieldId = (field: ContactField) => `${id}-${field}`;
  const sending = sendState === 'sending';

  function fail(text: string) {
    setSendState('error');
    setNotice(text);
  }

  function resetChallenge() {
    tokenRef.current = null;
    const widgetId = widgetIdRef.current;
    if (widgetId && window.turnstile) window.turnstile.reset(widgetId);
  }

  async function deliver(message: ContactMessage, token: string) {
    tokenRef.current = null;
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...message,
          website: honeypotRef.current?.value ?? '',
          turnstileToken: token,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        fields?: ContactErrors;
      };
      if (response.ok && result.ok) {
        setValues(EMPTY_MESSAGE);
        setErrors({});
        setSendState('sent');
        setNotice(`Thank you. Your message was sent, and replies will go to ${message.email}.`);
      } else if (result.error === 'invalid_fields' && result.fields) {
        setErrors(result.fields);
        fail('Some fields need another look.');
      } else if (result.error === 'verification_failed') {
        fail('The spam check did not go through. Please try sending again.');
      } else {
        fail('Your message could not be sent right now. Please try again in a few minutes.');
      }
    } catch {
      fail('Your message could not be sent. Check your connection and try again.');
    } finally {
      // Turnstile tokens work once, so get a fresh one for any later send.
      resetChallenge();
    }
  }

  function startSpamCheck() {
    if (checkStartedRef.current) return;
    checkStartedRef.current = true;
    loadTurnstile()
      .then((turnstile) => {
        const container = containerRef.current;
        if (!container) return;
        try {
          widgetIdRef.current =
            turnstile.render(container, {
              sitekey: siteKey,
              action: 'contact',
              theme: 'dark',
              size: 'flexible',
              appearance: 'interaction-only',
              callback: (token: string) => {
                tokenRef.current = token;
                setNeedsInteraction(false);
                const pending = pendingMessageRef.current;
                if (pending) {
                  pendingMessageRef.current = null;
                  void deliver(pending, token);
                }
              },
              'expired-callback': () => {
                tokenRef.current = null;
              },
              'timeout-callback': () => {
                tokenRef.current = null;
              },
              'before-interactive-callback': () => setNeedsInteraction(true),
              'after-interactive-callback': () => setNeedsInteraction(false),
              'error-callback': (code: string) => {
                console.warn('[contact] Turnstile reported an error:', code);
                tokenRef.current = null;
                if (pendingMessageRef.current) {
                  pendingMessageRef.current = null;
                  fail('The spam check could not finish. Please try sending again.');
                }
                return true;
              },
            }) ?? null;
        } catch (error) {
          // The script loaded, but Turnstile refused the widget settings, for example
          // a malformed site key. This is a setup problem, not the visitor's network.
          console.error('[contact] Turnstile could not render:', error);
          checkStartedRef.current = false;
          if (pendingMessageRef.current) {
            pendingMessageRef.current = null;
            fail('The spam check could not start. Please try again in a few minutes.');
          }
        }
      })
      .catch((error) => {
        console.error('[contact] Turnstile script did not load:', error);
        checkStartedRef.current = false;
        if (pendingMessageRef.current) {
          pendingMessageRef.current = null;
          fail(
            'The spam check could not load. Check your connection, or allow challenges.cloudflare.com if a content blocker is on, then try again.',
          );
        }
      });
  }

  function handleChange(field: ContactField) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => {
        if (!current[field]) return current;
        const next = { ...current };
        delete next[field];
        return next;
      });
    };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;

    const message = readContactMessage(values);
    const nextErrors = validateContactMessage(message);
    setErrors(nextErrors);
    if (hasContactErrors(nextErrors)) {
      setSendState('idle');
      setNotice('');
      const firstInvalid = CONTACT_FIELDS.find((field) => nextErrors[field]);
      if (firstInvalid) document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }

    setSendState('sending');
    setNotice('');
    const token = tokenRef.current;
    if (token) {
      void deliver(message, token);
      return;
    }
    pendingMessageRef.current = message;
    startSpamCheck();
  }

  const describedBy = (field: ContactField) => (errors[field] ? `${fieldId(field)}-error` : undefined);

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onFocus={startSpamCheck}
      aria-label="Contact form"
      className="relative mt-4 flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={fieldId('firstName')} label="First name" error={errors.firstName}>
          <input
            id={fieldId('firstName')}
            name="firstName"
            type="text"
            autoComplete="given-name"
            maxLength={CONTACT_LIMITS.firstName}
            required
            value={values.firstName}
            onChange={handleChange('firstName')}
            aria-invalid={errors.firstName ? true : undefined}
            aria-describedby={describedBy('firstName')}
            className={inputClass(Boolean(errors.firstName))}
          />
        </Field>
        <Field id={fieldId('lastName')} label="Last name (optional)" error={errors.lastName}>
          <input
            id={fieldId('lastName')}
            name="lastName"
            type="text"
            autoComplete="family-name"
            maxLength={CONTACT_LIMITS.lastName}
            value={values.lastName}
            onChange={handleChange('lastName')}
            aria-invalid={errors.lastName ? true : undefined}
            aria-describedby={describedBy('lastName')}
            className={inputClass(Boolean(errors.lastName))}
          />
        </Field>
      </div>

      <Field id={fieldId('email')} label="Email" error={errors.email}>
        <input
          id={fieldId('email')}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={CONTACT_LIMITS.email}
          required
          value={values.email}
          onChange={handleChange('email')}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={describedBy('email')}
          className={inputClass(Boolean(errors.email))}
        />
      </Field>

      <Field id={fieldId('message')} label="Message" error={errors.message}>
        <textarea
          id={fieldId('message')}
          name="message"
          rows={5}
          minLength={CONTACT_LIMITS.messageMin}
          maxLength={CONTACT_LIMITS.messageMax}
          required
          value={values.message}
          onChange={handleChange('message')}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={describedBy('message')}
          className={`${inputClass(Boolean(errors.message))} min-h-32 resize-y leading-relaxed`}
        />
      </Field>

      <div aria-hidden="true" className="absolute -left-[10000px] top-0 h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Leave this empty</label>
        <input
          ref={honeypotRef}
          id={`${id}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <div className="flex flex-col">
        {needsInteraction && (
          <p className="mb-3 text-sm font-light leading-relaxed text-still-white/[0.78]">
            Please complete the quick check below so your message can send.
          </p>
        )}
        {/* Turnstile stays invisible unless it needs the visitor to complete a check. */}
        <div ref={containerRef} className={needsInteraction ? 'mb-3' : undefined} />

        <button
          type="submit"
          disabled={sending}
          className="min-h-11 w-full rounded-2xl border border-still-white/[0.18] px-4 py-3 text-xs font-light uppercase tracking-[0.18em] text-still-white/[0.58] transition-all duration-300 hover:border-still-white/[0.30] hover:bg-still-white/[0.04] hover:text-still-white/[0.75] disabled:opacity-40"
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>

        <div role="status" aria-live="polite">
          {notice && (
            <p className="mt-3 text-sm font-light leading-relaxed text-still-white/[0.82]">{notice}</p>
          )}
        </div>
      </div>

      <p className="text-xs font-light leading-relaxed text-still-white/[0.55]">
        Your message is emailed to Green Phase Software LLC and is not saved by Exhale.
        Cloudflare Turnstile checks for spam once you start filling in the form.
      </p>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs uppercase tracking-[0.14em] font-light text-still-white/[0.70]">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-[13px] font-light leading-relaxed text-still-white/[0.82]">
          {error}
        </p>
      )}
    </div>
  );
}
