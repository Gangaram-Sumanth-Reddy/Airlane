/** Indian mobile numbers, stored as 10 digits starting with 6–9. */
export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local = digits;
  if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) local = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return local;
}

export function formatIndianMobile(local: string): string {
  return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
}

/** 10-digit Indian mobile → WhatsApp path digits, for example 8074241025 → 918074241025. */
export function toWhatsappDigits(input: string): string {
  const local = normalizeIndianMobile(input);
  return local ? `91${local}` : "";
}
