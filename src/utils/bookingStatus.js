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

// Admin যে অবস্থাগুলোতে booking cancel করতে পারে
export const CANCELLABLE_STATUSES = ["pending", "expired", "confirmed"];

// Owner ও Admin-এর তালিকার জন্য (Customer ও Owner-এর তথ্যসহ)
export function serializeBookingForStaff(doc, now = new Date()) {
  const base = serializeBookingListItem(doc, now);

  return {
    ...base,
    days: doc.days,
    customerName: doc.customerName,
    customerEmail: doc.customerEmail,
    contactNumber: doc.contactNumber,
    deliveryAddress: doc.deliveryAddress,
    notes: doc.notes ?? "",
    ownerName: doc.ownerName,
    ownerEmail: doc.ownerEmail,
    cancellable: CANCELLABLE_STATUSES.includes(base.bookingStatus),
  };
}