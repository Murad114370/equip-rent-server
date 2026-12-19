export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_RENTAL_DAYS = 365;

// বাংলাদেশের আজকের তারিখ (YYYY-MM-DD)
export const todayInDhaka = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

// "2026-12-25" → Date (UTC মধ্যরাত)। ভুল হলে null
export function parseDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }
  return date;
}

export function calculateRental({
  startDate,
  endDate,
  rentalType,
  rentalPrice,
  quantity,
}) {
  const days = Math.max(1, Math.round((endDate - startDate) / DAY_MS));

  let units = days;
  if (rentalType === "Weekly") units = Math.ceil(days / 7);
  if (rentalType === "Monthly") units = Math.ceil(days / 30);

  return { days, units, totalAmount: rentalPrice * units * quantity };
}

// Stripe পেজে দেখানোর জন্য: "25 Dec 2026 → 28 Dec 2026"
export const formatDateRange = (start, end) => {
  const fmt = (d) =>
    d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(start)} → ${fmt(end)}`;
};