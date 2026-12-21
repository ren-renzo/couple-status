import * as SecureStore from 'expo-secure-store';

const tokenKey = 'couple-widget.session-token';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export function readToken(): Promise<string | null> {
  return SecureStore.getItemAsync(tokenKey, options);
}

export function saveToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(tokenKey, token, options);
}

export function deleteToken(): Promise<void> {
  return SecureStore.deleteItemAsync(tokenKey, options);
}
