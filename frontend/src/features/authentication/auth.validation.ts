import type { LoginRequest, RegistrationRequest } from './auth.types';

export interface RegistrationForm extends RegistrationRequest {
  confirmPassword: string;
}

export type AuthFieldName = keyof RegistrationForm;
export type AuthErrors = Partial<Record<AuthFieldName, string>>;

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const character of value) {
    const code = character.charCodeAt(0);
    bytes += character.length === 2 ? 4 : code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
  }
  return bytes;
}

export function validateLogin({ email, password }: LoginRequest): AuthErrors {
  const errors: AuthErrors = {};
  const address = email.trim();

  if (!address) {
    errors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Enter your password.';
  }

  return errors;
}

export function validateRegistration(form: RegistrationForm): AuthErrors {
  const errors = validateLogin(form);

  const displayName = form.displayName.trim();
  if (!displayName) {
    errors.displayName = 'Enter your display name.';
  } else if (displayName.length > 250) {
    errors.displayName = 'Display name must be at most 250 characters long.';
  }
  if (form.email.trim().toLowerCase().length > 250) {
    errors.email = 'Email must be at most 250 characters long.';
  }
  if (form.password.length > 0 && form.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (utf8ByteLength(form.password) > 72) {
    errors.password = 'Password must be at most 72 UTF-8 bytes.';
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
