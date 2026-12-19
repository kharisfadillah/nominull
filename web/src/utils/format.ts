import { CurrencyCode } from '../types';

const USD_RATE = 16000;

export function formatMoney(amountIDR: number, currency: CurrencyCode, compact = false): string {
  const isNegative = amountIDR < 0;
  const absIDR = Math.abs(amountIDR);

  if (currency === 'USD') {
    const usd = absIDR / USD_RATE;
    if (compact) {
      if (usd >= 1000) {
        return `${isNegative ? '-' : ''}$${(usd / 1000).toFixed(1)}k`;
      }
      return `${isNegative ? '-' : ''}$${Math.round(usd).toLocaleString('en-US')}`;
    }
    return `${isNegative ? '-' : ''}$${usd.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }

  // IDR formatting
  if (compact) {
    if (absIDR >= 1_000_000_000) {
      return `${isNegative ? '-' : ''}Rp ${(absIDR / 1_000_000_000).toFixed(2)}B`;
    }
    if (absIDR >= 1_000_000) {
      const m = absIDR / 1_000_000;
      return `${isNegative ? '-' : ''}Rp ${m >= 100 ? m.toFixed(0) : m.toFixed(1)}M`;
    }
    if (absIDR >= 1_000) {
      return `${isNegative ? '-' : ''}Rp ${Math.round(absIDR / 1_000)}K`;
    }
    return `${isNegative ? '-' : ''}Rp ${absIDR}`;
  }

  return `${isNegative ? '-' : ''}Rp ${Math.round(absIDR).toLocaleString('id-ID')}`;
}

export function parseInputToIDR(rawValue: number, currency: CurrencyCode): number {
  if (currency === 'USD') {
    return Math.round(rawValue * USD_RATE);
  }
  return Math.round(rawValue);
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  if (!y || !m || !d) return isoDate;
  return `${String(d).padStart(2, '0')} ${months[m - 1]}`;
}

export function daysUntil(isoDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}
