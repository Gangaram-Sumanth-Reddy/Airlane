const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function createReference(prefix: "AL" | "EN", bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  if (bytes.length < 8) throw new Error("Reference entropy is too short.");
  let body = "";
  for (let index = 0; index < 8; index += 1) {
    body += ALPHABET[bytes[index] % ALPHABET.length];
  }
  return `${prefix}-${body}`;
}

export function createBookingReference(): string {
  return createReference("AL", crypto.getRandomValues(new Uint8Array(8)));
}

export function createEnquiryReference(): string {
  return createReference("EN", crypto.getRandomValues(new Uint8Array(8)));
}
