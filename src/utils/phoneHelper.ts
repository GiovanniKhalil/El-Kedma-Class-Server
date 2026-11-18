/**
 * Normalizes Egyptian and international phone numbers into digits for WhatsApp wa.me links.
 * Converts local Egyptian numbers (e.g., "01200001111" or "1200001111") -> "201200001111".
 */
export function normalizeWhatsAppDigits(phone: string | undefined | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits || digits.length < 7) return '';
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  if (digits.startsWith('20') && digits.length >= 11) {
    return digits;
  }
  if (digits.startsWith('0')) {
    return `2${digits}`;
  }
  return `20${digits}`;
}

export function formatWhatsAppUrl(
  phone: string | undefined | null,
  text?: string
): string | null {
  const intl = normalizeWhatsAppDigits(phone);
  if (!intl) return null;
  if (text && text.trim()) {
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${intl}`;
}
