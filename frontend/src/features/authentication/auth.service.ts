import type { LoginRequest, RegistrationRequest } from './auth.types';

export const AUTHENTICATION_UNAVAILABLE = 'Authentication is not connected yet.';

// Supply the confirmed endpoint when wiring the screen. The caller handles
// HTTP status and decodes the response according to the backend contract.
export function login(endpoint: string, { email, password }: LoginRequest): Promise<Response> {
  return postCredentials(endpoint, { email, password });
}

export function register(endpoint: string, { displayName, email, password }: RegistrationRequest): Promise<Response> {
  return postCredentials(endpoint, { displayName, email, password });
}

function postCredentials(endpoint: string, request: LoginRequest | RegistrationRequest): Promise<Response> {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}
