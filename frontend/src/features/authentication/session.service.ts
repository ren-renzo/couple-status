import { API_CONFIG } from '@/config/api.config';

import type { AuthResponse } from './auth.service';

export interface VerifiedSession extends AuthResponse {
  expiresAt: number;
}

export type ProtectedPath = `/api/${string}`;

export class SessionUnauthorizedError extends Error {
  constructor() {
    super('Your session has expired or is no longer valid. Sign in again.');
  }
}

export function fetchWithToken(path: ProtectedPath, token: string, options?: RequestInit): Promise<Response> {
  const { baseURL } = API_CONFIG;
  if (!baseURL) {
    throw new Error('Set EXPO_PUBLIC_API_URL to the API computer’s LAN address and reload the app.');
  }
  const headers = new Headers(options?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${baseURL}${path}`, { ...options, headers, credentials: 'omit' });
}

export async function verifySession(token: string): Promise<VerifiedSession> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetchWithToken('/api/auth/me', token, { signal: controller.signal }).catch(() => {
      throw new Error('Cannot verify your session. Check your connection and try again.');
    });
    if (response.status === 401) throw new SessionUnauthorizedError();
    if (!response.ok) throw new Error('Could not verify your session. Try again.');

    const session: Partial<VerifiedSession> | null = await response.json().catch(() => null);
    const user = session?.user;
    const expiresAt = session?.expiresAt;
    if (typeof user?.id !== 'string' || !user.id || typeof user.displayName !== 'string'
      || typeof user.email !== 'string' || typeof expiresAt !== 'number' || !Number.isSafeInteger(expiresAt)) {
      throw new Error('The server returned an unexpected session response.');
    }
    if (expiresAt <= Date.now()) throw new SessionUnauthorizedError();
    return { user, expiresAt };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Session verification timed out. Try again.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
