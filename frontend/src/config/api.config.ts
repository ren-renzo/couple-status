import { Platform } from 'react-native';

export const API_CONFIG = {
  baseURL: process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '')
    || (Platform.OS === 'web' ? 'http://localhost:5000' : undefined),
};
