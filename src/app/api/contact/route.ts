import { hasContactErrors, readContactMessage, validateContactMessage, type ContactMessage } from '@/lib/contact';

// Contact form endpoint for the privacy and terms pages. It checks the fields, verifies
// the Cloudflare Turnstile token, and emails the message through Cloudflare Email
// Service. Nothing is written to the Exhale database.

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
// greenphase.dev is onboarded to Cloudflare Email Sending, and dan@greenphase.dev is a
// verified destination address, which the Workers Free plan requires. Either can be
// overridden with CONTACT_FROM_EMAIL / CONTACT_TO_EMAIL.
const DEFAULT_CONTACT_FROM = 'exhale@greenphase.dev';
const DEFAULT_CONTACT_TO = 'dan@greenphase.dev';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 20_000;
const MAX_TOKEN_LENGTH = 2048;

interface EmailConfig {
  accountId: string;
  apiToken: string;
  from: string;
  to: string;
}

function respond(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status });
}

// Settings pasted into Vercel can carry stray spaces or line breaks, which would break
// the token check, the API URL, or the Authorization header. Treat blank as unset.
function setting(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

function readEmailConfig(): EmailConfig | null {
  const accountId = setting('CLOUDFLARE_ACCOUNT_ID');
  const apiToken = setting('CLOUDFLARE_EMAIL_API_TOKEN');
  if (!accountId || !apiToken) return null;
  return {
    accountId,
    apiToken,
    from: setting('CONTACT_FROM_EMAIL') ?? DEFAULT_CONTACT_FROM,
    to: setting('CONTACT_TO_EMAIL') ?? DEFAULT_CONTACT_TO,
  };
}

function clientIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip') || undefined;
}

async function verifyTurnstile(token: string, secret: string, ip: string | undefined): Promise<boolean> {
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error('[contact] turnstile siteverify returned', response.status);
      return false;
    }
    const result = (await response.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (result.success !== true) {
      console.warn('[contact] turnstile rejected the token:', result['error-codes']);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[contact] turnstile siteverify failed:', error);
    return false;
  }
}

function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildContactEmail(message: ContactMessage, config: EmailConfig) {
  const name = oneLine(`${message.firstName} ${message.lastName}`);
  const footer = 'Sent from the contact form on exhale.guide. Reply to this email to answer.';
  return {
    to: [config.to],
    from: config.from,
    reply_to: message.email,
    subject: `Exhale contact form: ${name}`,
    text: [`From: ${name} <${message.email}>`, '', message.message, '', footer].join('\n'),
    html: [
      `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(message.email)}&gt;</p>`,
      `<p style="white-space: pre-wrap">${escapeHtml(message.message)}</p>`,
      `<p style="color: #666666">${footer}</p>`,
    ].join('\n'),
  };
}

async function sendEmail(message: ContactMessage, config: EmailConfig): Promise<boolean> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.accountId)}/email/sending/send`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildContactEmail(message, config)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const result = (await response.json().catch(() => null)) as
      | { success?: boolean; errors?: { code: number; message: string }[] }
      | null;
    if (!response.ok || result?.success !== true) {
      console.error('[contact] email send failed:', response.status, result?.errors);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[contact] email send failed:', error);
    return false;
  }
}

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return respond(413, { error: 'too_large' });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond(400, { error: 'invalid_request' });
  }
  const fields = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};

  // People never see the honeypot field, so anything typed into it came from a bot.
  // Answer as if the message went through so the bot has nothing to learn.
  if (typeof fields.website === 'string' && fields.website.trim()) {
    return respond(200, { ok: true });
  }

  const message = readContactMessage(fields);
  const errors = validateContactMessage(message);
  if (hasContactErrors(errors)) return respond(400, { error: 'invalid_fields', fields: errors });

  const turnstileSecret = setting('TURNSTILE_SECRET_KEY');
  if (!turnstileSecret) {
    console.error('[contact] TURNSTILE_SECRET_KEY is not set');
    return respond(503, { error: 'not_configured' });
  }

  const token = typeof fields.turnstileToken === 'string' ? fields.turnstileToken : '';
  if (!token || token.length > MAX_TOKEN_LENGTH) return respond(400, { error: 'verification_failed' });
  if (!(await verifyTurnstile(token, turnstileSecret, clientIp(request)))) {
    return respond(400, { error: 'verification_failed' });
  }

  const emailConfig = readEmailConfig();
  if (!emailConfig) {
    console.error('[contact] Cloudflare Email Service settings are not set');
    return respond(503, { error: 'not_configured' });
  }

  if (!(await sendEmail(message, emailConfig))) return respond(502, { error: 'send_failed' });
  return respond(200, { ok: true });
}
