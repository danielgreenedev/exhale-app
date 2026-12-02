import { CONTACT_LIMITS, hasContactErrors, readContactMessage, validateContactMessage } from '@/lib/contact';

const valid = { firstName: 'Sam', lastName: '', email: 'sam@example.com', message: 'Hello' };

describe('readContactMessage', () => {
  it('trims strings and turns missing or non-string fields into empty strings', () => {
    expect(readContactMessage({ firstName: '  Sam ', lastName: 7, email: ' sam@example.com ', message: '\n hi there \n' })).toEqual({
      firstName: 'Sam',
      lastName: '',
      email: 'sam@example.com',
      message: 'hi there',
    });
    expect(readContactMessage(null)).toEqual({ firstName: '', lastName: '', email: '', message: '' });
  });
});

describe('validateContactMessage', () => {
  it('accepts a message without a last name', () => {
    expect(validateContactMessage(valid)).toEqual({});
  });

  it('requires a first name, an email, and a message', () => {
    const errors = validateContactMessage({ firstName: '', lastName: '', email: '', message: '' });
    expect(Object.keys(errors).sort()).toEqual(['email', 'firstName', 'message']);
    expect(hasContactErrors(errors)).toBe(true);
  });

  it('requires at least 4 characters of message', () => {
    expect(validateContactMessage({ ...valid, message: 'abc' }).message).toBe('Write at least 4 characters.');
    expect(validateContactMessage({ ...valid, message: 'abcd' }).message).toBeUndefined();
  });

  it('rejects malformed email addresses', () => {
    for (const email of ['sam', 'sam@', 'sam@example', 'sam @example.com', 'a@b@c.com']) {
      expect(validateContactMessage({ ...valid, email }).email).toBe('Check your email address.');
    }
  });

  it('enforces the length limits', () => {
    const long = (length: number) => 'a'.repeat(length);
    const errors = validateContactMessage({
      firstName: long(CONTACT_LIMITS.firstName + 1),
      lastName: long(CONTACT_LIMITS.lastName + 1),
      email: `${long(CONTACT_LIMITS.email)}@example.com`,
      message: long(CONTACT_LIMITS.messageMax + 1),
    });
    expect(Object.keys(errors).sort()).toEqual(['email', 'firstName', 'lastName', 'message']);
    expect(validateContactMessage({ ...valid, message: long(CONTACT_LIMITS.messageMax) })).toEqual({});
  });
});
