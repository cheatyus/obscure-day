const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const INVITE_CODE_REGEX = /^[A-Za-z0-9_-]{12,32}$/;

export const CANONICAL_WEB_ORIGIN = 'https://cheatyus.github.io/obscure-day';

export function generateInviteCode(length = 16): string {
  const targetLen = Math.min(32, Math.max(12, length));
  const cryptoObj = globalThis.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(targetLen);
    cryptoObj.getRandomValues(bytes);
    let result = '';
    for (let i = 0; i < targetLen; i++) {
      result += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return result;
  }

  let fallback = '';
  for (let i = 0; i < targetLen; i++) {
    fallback += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return fallback;
}

export function isValidInviteCode(code?: string | null): boolean {
  return typeof code === 'string' && INVITE_CODE_REGEX.test(code.trim());
}

export function buildWebInviteUrl(inviteCode: string): string {
  return `${CANONICAL_WEB_ORIGIN}/?invite=${encodeURIComponent(inviteCode.trim())}`;
}

export function buildAppInviteUrl(inviteCode: string): string {
  return `obscureday://invite/${encodeURIComponent(inviteCode.trim())}`;
}

export function extractInviteCodeFromInput(rawInput?: string | null): string | null {
  if (!rawInput) return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (isValidInviteCode(trimmed)) {
    return trimmed;
  }

  const queryMatch = trimmed.match(/[?&#]invite=([A-Za-z0-9_-]{12,32})/i);
  if (queryMatch && isValidInviteCode(queryMatch[1])) {
    return queryMatch[1];
  }

  const pathMatch = trimmed.match(/\/invite\/([A-Za-z0-9_-]{12,32})(?:[/?#]|$)/i);
  if (pathMatch && isValidInviteCode(pathMatch[1])) {
    return pathMatch[1];
  }

  const tokenMatch = trimmed.match(/\b([A-Za-z0-9_-]{12,32})\b/);
  if (tokenMatch && isValidInviteCode(tokenMatch[1])) {
    return tokenMatch[1];
  }

  return null;
}
