/**
 * @jest-environment node
 */
import { POST } from '@/app/api/contact/route';

const ENV_KEYS = [
  'TURNSTILE_SECRET_KEY',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_EMAIL_API_TOKEN',
  'CONTACT_FROM_EMAIL',
  'CONTACT_TO_EMAIL',
] as const;

const configured = {
  TURNSTILE_SECRET_KEY: 'turnstile-secret',
  CLOUDFLARE_ACCOUNT_ID: 'account-123',
  CLOUDFLARE_EMAIL_API_TOKEN: 'email-token',
};

const validBody = {
  firstName: 'Sam',
  lastName: 'Lee',
  email: 'sam@example.com',
  message: 'Hello there',
  website: '',
  turnstileToken: 'token-abc',
};

function contactRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

let fetchMock: jest.SpyInstance;

function mockUpstream({ turnstile = { success: true }, email = { success: true, errors: [] }, emailStatus = 200 } = {}) {
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('turnstile/v0/siteverify')) return jsonResponse(turnstile);
    if (url.includes('/email/sending/send')) return jsonResponse(email, emailStatus);
    throw new Error(`unexpected fetch ${url}`);
  });
}

function callTo(fragment: string) {
  return fetchMock.mock.calls.find(([input]) => String(input).includes(fragment));
}

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, configured);
  fetchMock = jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  for (const key of ENV_KEYS) delete process.env[key];
});

describe('POST /api/contact', () => {
  it('verifies the Turnstile token and sends the email', async () => {
    mockUpstream();
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });

    const verify = callTo('siteverify');
    expect(verify?.[0]).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    const verifyBody = verify?.[1]?.body as URLSearchParams;
    expect(verifyBody.get('secret')).toBe('turnstile-secret');
    expect(verifyBody.get('response')).toBe('token-abc');
    expect(verifyBody.get('remoteip')).toBe('203.0.113.7');

    const send = callTo('/email/sending/send');
    expect(send?.[0]).toBe('https://api.cloudflare.com/client/v4/accounts/account-123/email/sending/send');
    expect((send?.[1]?.headers as Record<string, string>).Authorization).toBe('Bearer email-token');
    const email = JSON.parse(String(send?.[1]?.body));
    expect(email).toMatchObject({
      to: ['dan@greenphase.dev'],
      from: 'exhale@greenphase.dev',
      reply_to: 'sam@example.com',
      subject: 'Exhale contact form: Sam Lee',
    });
    expect(email.text).toContain('From: Sam Lee <sam@example.com>');
    expect(email.text).toContain('Hello there');
  });

  it('trims stray spaces and line breaks from pasted settings', async () => {
    process.env.TURNSTILE_SECRET_KEY = ' turnstile-secret\n';
    process.env.CLOUDFLARE_ACCOUNT_ID = 'account-123 ';
    process.env.CLOUDFLARE_EMAIL_API_TOKEN = '\temail-token \n';
    process.env.CONTACT_TO_EMAIL = '   ';
    mockUpstream();
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(200);
    expect((callTo('siteverify')?.[1]?.body as URLSearchParams).get('secret')).toBe('turnstile-secret');
    const send = callTo('/email/sending/send');
    expect(send?.[0]).toBe('https://api.cloudflare.com/client/v4/accounts/account-123/email/sending/send');
    expect((send?.[1]?.headers as Record<string, string>).Authorization).toBe('Bearer email-token');
    expect(JSON.parse(String(send?.[1]?.body)).to).toEqual(['dan@greenphase.dev']);
  });

  it('lets environment variables override the sender and recipient', async () => {
    process.env.CONTACT_FROM_EMAIL = 'forms@greenphase.dev';
    process.env.CONTACT_TO_EMAIL = 'support@greenphase.dev';
    mockUpstream();
    await POST(contactRequest(validBody));
    const email = JSON.parse(String(callTo('/email/sending/send')?.[1]?.body));
    expect(email.from).toBe('forms@greenphase.dev');
    expect(email.to).toEqual(['support@greenphase.dev']);
  });

  it('escapes HTML and keeps line breaks out of the subject', async () => {
    mockUpstream();
    const response = await POST(
      contactRequest({ ...validBody, firstName: 'Sam\r\nBcc: x@y.z', lastName: '', message: '<script>alert(1)</script> & more' }),
    );
    expect(response.status).toBe(200);
    const email = JSON.parse(String(callTo('/email/sending/send')?.[1]?.body));
    expect(email.subject).toBe('Exhale contact form: Sam Bcc: x@y.z');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; more');
    expect(email.html).not.toContain('<script>');
  });

  it('answers a filled honeypot as a success without sending anything', async () => {
    const response = await POST(contactRequest({ ...validBody, website: 'https://spam.example' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns field errors without calling Turnstile or the email API', async () => {
    const response = await POST(contactRequest({ ...validBody, firstName: '', message: 'hey' }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('invalid_fields');
    expect(Object.keys(body.fields).sort()).toEqual(['firstName', 'message']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a body that is not JSON', async () => {
    const response = await POST(contactRequest('not json'));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_request' });
  });

  it('rejects an oversized body', async () => {
    const response = await POST(contactRequest(validBody, { 'content-length': '50000' }));
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a missing token', async () => {
    const response = await POST(contactRequest({ ...validBody, turnstileToken: '' }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'verification_failed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not send when Turnstile rejects the token', async () => {
    mockUpstream({ turnstile: { success: false, 'error-codes': ['timeout-or-duplicate'] } as never });
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'verification_failed' });
    expect(callTo('/email/sending/send')).toBeUndefined();
  });

  it('does not send when siteverify cannot be reached', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports not_configured without a Turnstile secret', async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports not_configured after the spam check when email settings are missing', async () => {
    delete process.env.CLOUDFLARE_EMAIL_API_TOKEN;
    mockUpstream();
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'not_configured' });
    expect(callTo('/email/sending/send')).toBeUndefined();
  });

  it('reports send_failed when the email API refuses', async () => {
    mockUpstream({
      email: { success: false, errors: [{ code: 10102, message: 'email.sending.error.authentication.forbidden' }] } as never,
      emailStatus: 403,
    });
    const response = await POST(contactRequest(validBody));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'send_failed' });
  });
});
