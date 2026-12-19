import { DAY_MS, parseDateOnly, todayInDhaka } from "./pricing.js";

export const HOLD_MINUTES = 30;

// যে booking গুলো স্টক আটকে রাখে: নিশ্চিত/চলমান, অথবা মেয়াদ ফুরায়নি এমন pending
export const activeBookingFilter = (now = new Date()) => ({
  $or: [
    { bookingStatus: { $in: ["confirmed", "active"] } },
    { bookingStatus: "pending", holdExpiresAt: { $gt: now } },
  ],
});

// নির্বাচিত তারিখের মধ্যে কোনো এক দিনে সর্বোচ্চ কয়টা ইউনিট আটকানো
export function peakUsage(bookings, start, end) {
  let peak = 0;
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    let used = 0;
    for (const b of bookings) {
      if (b.startDate.getTime() <= t && b.endDate.getTime() >= t) {
        used += b.quantity;
      }
    }
    peak = Math.max(peak, used);
  }
  return peak;
}

const BOOKING_PROJECTION = { quantity: 1, startDate: 1, endDate: 1 };

// নির্দিষ্ট তারিখ-পরিসরে সর্বোচ্চ কয়টা ইউনিট আটকানো
export async function getPeakForRange(
  bookings,
  equipmentId,
  start,
  end,
  now = new Date()
) {
  const rows = await bookings
    .find(
      {
        equipmentId,
        startDate: { $lte: end },
        endDate: { $gte: start },
        ...activeBookingFilter(now),
      },
      { projection: BOOKING_PROJECTION }
    )
    .toArray();

  return peakUsage(rows, start, end);
}

// আজ থেকে ভবিষ্যতের যেকোনো দিনে সর্বোচ্চ কয়টা ইউনিট আটকানো
// (মোট stock থেকে এটা বাদ দিলে "যেকোনো তারিখে নিশ্চিত খালি" সংখ্যা পাওয়া যায়)
export async function getReservedPeak(bookings, equipmentId, now = new Date()) {
  const today = parseDateOnly(todayInDhaka());

  const rows = await bookings
    .find(
      {
        equipmentId,
        endDate: { $gte: today },
        ...activeBookingFilter(now),
      },
      { projection: BOOKING_PROJECTION }
    )
    .toArray();

  if (rows.length === 0) return 0;

  const earliest = Math.min(...rows.map((r) => r.startDate.getTime()));
  const latest = Math.max(...rows.map((r) => r.endDate.getTime()));

  return peakUsage(rows, new Date(Math.max(today.getTime(), earliest)), new Date(latest));
}
// আজ থেকে ভবিষ্যতে চলমান booking আছে এমন সব equipment-এর
// সর্বোচ্চ আটকানো ইউনিট: Map<equipmentId(string), সংখ্যা>
export async function getReservedMap(bookings, now = new Date()) {
  const today = parseDateOnly(todayInDhaka());

  const rows = await bookings
    .find(
      { endDate: { $gte: today }, ...activeBookingFilter(now) },
      { projection: { equipmentId: 1, quantity: 1, startDate: 1, endDate: 1 } }
    )
    .toArray();

  const byEquipment = new Map();
  for (const row of rows) {
    const list = byEquipment.get(row.equipmentId);
    if (list) list.push(row);
    else byEquipment.set(row.equipmentId, [row]);
  }

  const reserved = new Map();
  for (const [equipmentId, list] of byEquipment) {
    const earliest = Math.min(...list.map((r) => r.startDate.getTime()));
    const latest = Math.max(...list.map((r) => r.endDate.getTime()));
    reserved.set(
      equipmentId,
      peakUsage(
        list,
        new Date(Math.max(today.getTime(), earliest)),
        new Date(latest)
      )
    );
  }

  return reserved;
}