import { Clipboard } from 'react-native';

export async function copyPairingCode(code: string) {
  Clipboard.setString(code);
}
