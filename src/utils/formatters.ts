const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const pctFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return brlFormatter.format(safe);
}

export function formatSignedBRL(value: number, type: 'income' | 'expense'): string {
  const abs = Math.abs(Number.isFinite(value) ? value : 0);
  const formatted = brlFormatter.format(abs);
  return type === 'income' ? `+${formatted}` : `-${formatted}`;
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${pctFormatter.format(safe)}%`;
}

export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDateBR(dateISO: string, now: Date = new Date()): string {
  const today = toLocalDateISO(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const yesterday = toLocalDateISO(yesterdayDate);

  if (dateISO === today) return 'Hoje';
  if (dateISO === yesterday) return 'Ontem';

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  if (!match) return dateISO;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function pluralizePt(count: number, singular: string, plural: string): string {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`;
}

export function formatCompactDomain(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const combined = `${host}${path}`;
    return combined.length > 36 ? `${combined.slice(0, 22)}…${combined.slice(-11)}` : combined;
  } catch {
    return url.length > 36 ? `${url.slice(0, 22)}…${url.slice(-11)}` : url;
  }
}

export function sanitizeExternalUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    if (!parsed.hostname.includes('.')) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}
