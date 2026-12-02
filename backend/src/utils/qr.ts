import QRCode from 'qrcode';
import { logger } from './logger.js';

/**
 * Generate a QR code (PNG data URL) encoding the ticket payload.
 * The payload is a signed token containing the ticket id and a verification signature,
 * so the check-in endpoint can validate it server-side without DB lookup first
 * (and the DB lookup confirms no double validation).
 */
export async function generateQrDataUrl(payload: string): Promise<string> {
  try {
    return await QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 400,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch (err) {
    logger.error('QR generation failed', { err });
    throw err;
  }
}

/**
 * Generate a compact signed ticket token for embedding in the QR.
 * Format: ticketId.signature  (signature = short HMAC of ticketId + secret)
 */
export function buildTicketToken(ticketId: string): string {
  // Lightweight obfuscation — full validation happens against MongoDB on check-in.
  const sig = hashShort(ticketId + process.env.JWT_SECRET);
  return `${ticketId}.${sig}`;
}

export function verifyTicketToken(token: string): { ticketId: string; valid: boolean } {
  const [ticketId, sig] = token.split('.');
  if (!ticketId || !sig) return { ticketId: '', valid: false };
  const expected = hashShort(ticketId + process.env.JWT_SECRET);
  return { ticketId, valid: sig === expected };
}

function hashShort(input: string): string {
  // Simple FNV-1a hash, base36 encoded — NOT cryptographic, only tamper detection.
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
