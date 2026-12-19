import { getCollections } from "../config/db.js";
import { PAYMENT_CURRENCY, toMinorUnits } from "../config/stripe.js";
import { httpError } from "../utils/httpError.js";
import { parseId } from "../utils/parseId.js";

let indexesReady = null;
const ensureIndexes = (payments) => {
  if (!indexesReady) {
    indexesReady = Promise.all([
      payments.createIndex({ sessionId: 1 }, { unique: true }),
      payments.createIndex({ transactionId: 1 }),
      payments.createIndex({ ownerEmail: 1, paidAt: -1 }),
    ]).catch((error) => {
      indexesReady = null;
      throw error;
    });
  }
  return indexesReady;
};

export async function fulfillCheckoutSession(session, { customerEmail } = {}) {
  const bookingId = session.metadata?.bookingId ?? "";
  const _id = parseId(bookingId);
  if (!_id) throw httpError(400, "Invalid booking reference");

  const { bookings, payments } = await getCollections();

  const booking = await bookings.findOne({ _id });
  if (!booking) throw httpError(404, "Booking not found");

  if (customerEmail && booking.customerEmail !== customerEmail) {
    throw httpError(403, "This payment does not belong to you");
  }
  if (session.payment_status !== "paid") {
    throw httpError(409, "Payment has not been completed yet");
  }
  if (
    session.currency !== PAYMENT_CURRENCY ||
    session.amount_total !== toMinorUnits(booking.totalAmount)
  ) {
    throw httpError(400, "Payment amount does not match the booking");
  }

  await ensureIndexes(payments);
  const paidAt = new Date();

  // শুধু প্রথমবার paid করে; আগেই paid হলে null ফেরে
  const updated = await bookings.findOneAndUpdate(
    { _id, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        paymentStatus: "paid",
        bookingStatus: "confirmed",
        paidAt,
        stripeSessionId: session.id,
        updatedAt: paidAt,
      },
      $unset: { holdExpiresAt: "" },
    },
    { returnDocument: "after" }
  );

  const transactionId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? session.id);

  // একই session-এর জন্য payments-এ একটাই রেকর্ড
  await payments.updateOne(
    { sessionId: session.id },
    {
      $setOnInsert: {
        bookingId,
        transactionId,
        sessionId: session.id,
        customerEmail: booking.customerEmail,
        customerName: booking.customerName,
        ownerEmail: booking.ownerEmail,
        equipmentId: booking.equipmentId,
        equipmentName: booking.equipmentName,
        amount: booking.totalAmount,
        currency: PAYMENT_CURRENCY,
        status: "succeeded",
        paidAt,
      },
    },
    { upsert: true }
  );

  const current = updated ?? (await bookings.findOne({ _id }));
  return { booking: current, alreadyPaid: !updated };
}