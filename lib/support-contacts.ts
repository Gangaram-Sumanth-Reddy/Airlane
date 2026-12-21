export function getSupportContacts() {
  return {
    supportPhone: process.env.AIRLANE_SUPPORT_PHONE || "+91 98765 43210",
    supportEmail: process.env.AIRLANE_SUPPORT_EMAIL || "support@airlane.in",
    whatsapp: process.env.AIRLANE_WHATSAPP_NUMBER || "919876543210",
  };
}
