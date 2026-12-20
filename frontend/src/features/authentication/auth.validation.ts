import type { LoginRequest, RegistrationRequest } from './auth.types';

export interface RegistrationForm extends RegistrationRequest {
  confirmPassword: string;
}

export type AuthFieldName = keyof RegistrationForm;
export type AuthErrors = Partial<Record<AuthFieldName, string>>;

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

  if (!form.displayName.trim()) {
    errors.displayName = 'Enter your display name.';
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
