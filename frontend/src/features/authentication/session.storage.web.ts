// The provider keeps the web development token in memory until the page reloads.
export async function readToken(): Promise<null> {
  return null;
}

export async function saveToken(_token: string): Promise<void> {}

export async function deleteToken(): Promise<void> {}
