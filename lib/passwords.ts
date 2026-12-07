/** Shared password rules. Eight characters is the minimum, so an 8-digit password is valid. */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

export function validatePasswordChange(input: {
  current: string;
  next: string;
  confirm: string;
  currentMatches: boolean;
}): string | null {
  if (!input.currentMatches) return "Current password is not correct.";
  if (input.next.length < PASSWORD_MIN) {
    return `New password must be at least ${PASSWORD_MIN} characters.`;
  }
  if (input.next.length > PASSWORD_MAX) return "New password is too long.";
  if (input.next !== input.confirm) return "New password and confirmation do not match.";
  if (input.next === input.current) return "Choose a password that is different from the current one.";
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters.`;
  }
  if (password.length > PASSWORD_MAX) return "Password is too long.";
  return null;
}
