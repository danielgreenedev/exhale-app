// Rules for the contact form on the policy pages. The form checks these for quick
// feedback, and /api/contact checks them again, because only the server check counts.

export const CONTACT_LIMITS = {
  firstName: 80,
  lastName: 80,
  email: 254,
  messageMin: 4,
  messageMax: 5000,
} as const;

export interface ContactMessage {
  firstName: string;
  lastName: string;
  email: string;
  message: string;
}

export type ContactField = keyof ContactMessage;
export type ContactErrors = Partial<Record<ContactField, string>>;

export const CONTACT_FIELDS: ContactField[] = ['firstName', 'lastName', 'email', 'message'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function readContactMessage(input: unknown): ContactMessage {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  return {
    firstName: trimmed(source.firstName),
    lastName: trimmed(source.lastName),
    email: trimmed(source.email),
    message: trimmed(source.message),
  };
}

export function validateContactMessage(message: ContactMessage): ContactErrors {
  const errors: ContactErrors = {};

  if (!message.firstName) {
    errors.firstName = 'Add your first name.';
  } else if (message.firstName.length > CONTACT_LIMITS.firstName) {
    errors.firstName = `Keep your first name to ${CONTACT_LIMITS.firstName} characters or fewer.`;
  }

  if (message.lastName.length > CONTACT_LIMITS.lastName) {
    errors.lastName = `Keep your last name to ${CONTACT_LIMITS.lastName} characters or fewer.`;
  }

  if (!message.email) {
    errors.email = 'Add your email address so you can get a reply.';
  } else if (message.email.length > CONTACT_LIMITS.email || !EMAIL_PATTERN.test(message.email)) {
    errors.email = 'Check your email address.';
  }

  if (message.message.length < CONTACT_LIMITS.messageMin) {
    errors.message = `Write at least ${CONTACT_LIMITS.messageMin} characters.`;
  } else if (message.message.length > CONTACT_LIMITS.messageMax) {
    errors.message = 'Keep your message to 5,000 characters or fewer.';
  }

  return errors;
}

export function hasContactErrors(errors: ContactErrors): boolean {
  return Object.keys(errors).length > 0;
}
