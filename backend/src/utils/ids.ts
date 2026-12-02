import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 12);

export function newPublicId(prefix = ''): string {
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}${prefix ? '-' : ''}${ts}${nanoid(6)}`;
}

export function newTicketCode(): string {
  // Human-readable ticket code: TK-XXXXXXXXXX
  return `TK-${nanoid(10)}`;
}

export function newOrderCode(): string {
  return `ORD-${nanoid(10)}`;
}

export function newReservationId(): string {
  return `RES-${nanoid(12)}`;
}

export function newPaymentRef(): string {
  return `PAY-${nanoid(12)}`;
}

export function formatMoney(amount: number, currency = 'XOF'): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
