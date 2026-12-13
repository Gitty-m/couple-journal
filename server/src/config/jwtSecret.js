/** What server/.env.example ships with: it is public, so anyone could sign in as anyone with it. */
const PLACEHOLDER = 'change-me-to-a-long-random-string';

export const isRealSecret = (secret) => Boolean(secret?.trim()) && secret !== PLACEHOLDER;
