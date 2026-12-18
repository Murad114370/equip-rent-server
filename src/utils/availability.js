import { DAY_MS } from "./pricing.js";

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