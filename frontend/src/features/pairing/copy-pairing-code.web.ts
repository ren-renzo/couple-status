export async function copyPairingCode(code: string) {
  await navigator.clipboard.writeText(code);
}
