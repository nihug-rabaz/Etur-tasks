/** wa.me needs an international number: 050-1234567 → 972501234567. */
export function normalizeWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  return digits.startsWith("0") ? `972${digits.slice(1)}` : digits;
}

/** Build a WhatsApp click-to-chat URL (wa.me). Without a phone, WhatsApp asks for the contact. */
export function buildWaMeUrl(phone: string, text?: string): string {
  const digits = normalizeWaPhone(phone);
  const base = `https://wa.me/${digits}`;
  if (!text?.trim()) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}
