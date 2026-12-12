/**
 * Profile rules: full name and @username. The frontend mirrors these in src/profile.ts;
 * keep the two in step.
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const NAME_MAX = 60;

/** Handles nobody may take: they could pass for Zitere staff or app pages. */
const RESERVED = new Set([
  'admin',
  'administrator',
  'api',
  'help',
  'me',
  'mod',
  'official',
  'pay',
  'root',
  'security',
  'settings',
  'staff',
  'support',
  'system',
  'team',
  'zitere',
]);

/** Trims and collapses spaces. */
export function cleanName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
}

/** Lower-case, without a leading @. */
export function cleanUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/^@/, '').toLowerCase() : '';
}

/** An error message, or null when the name is fine. */
export function nameError(name: string): string | null {
  if (name.length < 2) return 'Enter your full name';
  if (name.length > NAME_MAX) return `Keep your name under ${NAME_MAX} characters`;
  // Letters (any script), spaces, hyphens, apostrophes and dots: "Ada Obi-Eze", "D'Souza", "J. Doe".
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) return 'Use letters only in your name';
  return null;
}

/** An error message, or null when the username is well formed (not whether it is free). */
export function usernameError(username: string): string | null {
  if (username.length < USERNAME_MIN) return `Username needs at least ${USERNAME_MIN} characters`;
  if (username.length > USERNAME_MAX) return `Username can be at most ${USERNAME_MAX} characters`;
  if (!/^[a-z]/.test(username)) return 'Username must start with a letter';
  if (!/^[a-z][a-z0-9_]*$/.test(username)) return 'Use only letters, numbers and _';
  if (username.startsWith('ztr_') || RESERVED.has(username)) return 'That username is reserved';
  return null;
}
