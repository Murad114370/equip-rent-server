import { parseDateOnly, todayInDhaka } from "./pricing.js";

// পেমেন্ট এখনো করা যাবে কি না (pending এবং hold-এর মেয়াদ বাকি)
export const isPayable = (booking, now = new Date()) =>
  booking.bookingStatus === "pending" &&
  booking.paymentStatus === "pending" &&
  Boolean(booking.holdExpiresAt) &&
  booking.holdExpiresAt > now;

// ডাটাবেসের status + আজকের তারিখ থেকে দেখানোর status
export function getDisplayStatus(booking, now = new Date()) {
  if (booking.bookingStatus === "pending") {
    return booking.paymentStatus === "pending" && !isPayable(booking, now)
      ? "expired"
      : "pending";
  }

  if (booking.bookingStatus === "confirmed") {
    const today = parseDateOnly(todayInDhaka());
    if (booking.endDate < today) return "completed";
    if (booking.startDate <= today) return "active";
    return "confirmed";
  }

  return booking.bookingStatus; // active, completed, cancelled
}

// তালিকার জন্য সংক্ষিপ্ত রূপ
export function serializeBookingListItem(doc, now = new Date()) {
  const payable = isPayable(doc, now);

  return {
    id: doc._id.toString(),
    equipmentId: doc.equipmentId,
    equipmentName: doc.equipmentName,
    equipmentImage: doc.equipmentImage ?? null,
    startDate: doc.startDate,
    endDate: doc.endDate,
    quantity: doc.quantity,
    totalAmount: doc.totalAmount,
    paymentStatus: doc.paymentStatus,
    bookingStatus: getDisplayStatus(doc, now),
    payable,
    holdExpiresAt: payable ? doc.holdExpiresAt : null,
    createdAt: doc.createdAt,
  };
}