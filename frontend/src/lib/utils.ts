import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatPrice(amount: number, currency = 'XOF'): string {
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatDate(date: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('fr-FR', opts ?? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(date: string | Date): string {
  return `${formatDate(date)} à ${formatTime(date)}`;
}

export function formatCompactDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function classNames(...args: any[]): string {
  return args.filter(Boolean).join(' ');
}

export function availabilityLabel(status: string): string {
  const map: Record<string, string> = {
    available: 'Disponible',
    coming_soon: 'Bientôt disponible',
    almost_sold_out: 'Presque épuisé',
    sold_out: 'Complet',
    sales_closed: 'Ventes fermées',
  };
  return map[status] ?? status;
}

export function availabilityColor(status: string): string {
  const map: Record<string, string> = {
    available: 'bg-green-100 text-green-700',
    coming_soon: 'bg-blue-100 text-blue-700',
    almost_sold_out: 'bg-amber-100 text-amber-700',
    sold_out: 'bg-red-100 text-red-700',
    sales_closed: 'bg-ink-200 text-ink-700',
  };
  return map[status] ?? 'bg-ink-100 text-ink-700';
}

export function countdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
