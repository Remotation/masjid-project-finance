/** Login names are stored lowercase. `hussainbotad` is a valid username. */

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function usernameError(value: string): string | null {
  const username = normalizeUsername(value);
  if (!/^[a-z0-9](?:[a-z0-9._-]{0,38}[a-z0-9])?$/.test(username) || username.length < 3 || username.length > 40) {
    return "Username must be 3–40 characters: letters, numbers, dots, underscores, or hyphens.";
  }
  return null;
}
