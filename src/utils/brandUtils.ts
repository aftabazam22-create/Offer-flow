export function getBrandInitials(websiteName?: string): string {
  const clean = (websiteName || 'Offer Flow').trim();
  if (!clean) return 'OF';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function normalizeBdPhone(raw?: string, fallback = '01745329020'): string {
  const digits = (raw || '').replace(/[^\d+]/g, '').trim();
  return digits || fallback;
}

export function formatWhatsAppHref(rawPhone?: string, message?: string): string {
  const digitsOnly = (rawPhone || '01745329020').replace(/\D/g, '') || '01745329020';
  const intl = digitsOnly.startsWith('88') ? digitsOnly : `88${digitsOnly}`;
  if (message && message.trim()) {
    return `https://wa.me/${intl}?text=${encodeURIComponent(message.trim())}`;
  }
  return `https://wa.me/${intl}`;
}
