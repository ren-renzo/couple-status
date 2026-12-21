import { API_CONFIG } from '../../config/api.config';
import type { LoginRequest, RegistrationRequest } from './auth.types';

export const AUTHENTICATION_UNAVAILABLE = 'Authentication is not connected yet.';

export interface AuthResponse {
  user: {
    id: string;
    displayName: string;
    email: string;
  };
}

export interface RegistrationResponse extends AuthResponse {
  message: string;
}

export interface LoginResponse extends AuthResponse {
  message: string;
  token: string;
}

async function parseJsonSafely(response: Response): Promise<any | null> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

//================================ L o g i n ==========================================

export async function login({ email, password }: LoginRequest): Promise<LoginResponse> {
  const baseURL = API_CONFIG.baseURL;
  if (!baseURL) {
    throw new Error('Set EXPO_PUBLIC_API_URL to the API computer’s LAN address and reload the app.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseURL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
      signal: controller.signal,
    }).catch(() => {
      throw new Error('Cannot connect to the server. Check your connection and try again.');
    });

    if (response.status === 401) {
      throw new Error('Invalid email or password.');
    }
    if (response.status === 400) {
      throw new Error('Check your email and password and try again.');
    }
    if (!response.ok) {
      throw new Error(`Could not log in (status ${response.status}). Try again.`);
    }

    const body: Partial<LoginResponse> | null = await parseJsonSafely(response);
    const user = body?.user;
    if (response.status !== 200 || typeof body?.message !== 'string' || !body.message.trim()
      || typeof body.token !== 'string' || !body.token.trim()
      || typeof user?.id !== 'string' || !user.id
      || typeof user.displayName !== 'string' || typeof user.email !== 'string') {
      throw new Error('The server returned an unexpected login response.');
    }
    return { message: body.message, token: body.token, user };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('The request took too long. Try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

//================================ R e g i s t e r ==========================================

export async function register({ displayName, email, password }: RegistrationRequest): Promise<RegistrationResponse> {
  const baseURL = API_CONFIG.baseURL;
  if (!baseURL) {
    throw new Error('Set EXPO_PUBLIC_API_URL to the API computer’s LAN address and reload the app.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseURL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName, email, password }),
      signal: controller.signal,
    }).catch(() => {
      throw new Error('Cannot connect to the server. Check your connection and try again.');
    });
    const body: Partial<RegistrationResponse> | null = await parseJsonSafely(response);
    if (!response.ok) {
      if (response.status >= 500) {
        throw new Error('The server couldn’t create your account. Try again.');
      }
      throw new Error(typeof body?.message === 'string' && body.message
        ? body.message
        : `Could not create your account (status ${response.status}).`);
    }

    const user = body?.user;
    if (response.status !== 201 || typeof body?.message !== 'string' || !body.message
      || typeof user?.id !== 'string' || typeof user.displayName !== 'string' || typeof user.email !== 'string') {
      throw new Error('The server returned an unexpected registration response.');
    }
    return { message: body.message, user };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('The request took too long. Try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
