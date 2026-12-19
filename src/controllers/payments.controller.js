import { getCollections } from "../config/db.js";
import {
  getStripe,
  MAX_MINOR_UNITS,
  PAYMENT_CURRENCY,
  toMinorUnits,
} from "../config/stripe.js";
import { fulfillCheckoutSession } from "../services/payment.service.js";
import { httpError } from "../utils/httpError.js";
import { parseId } from "../utils/parseId.js";
import { serializeBooking } from "../utils/serialize.js";
import { formatDateRange } from "../utils/pricing.js";

const SESSION_MINUTES = 31; // Stripe-এর সর্বনিম্ন মেয়াদ ৩০ মিনিট
const HOLD_MINUTES_ON_PAY = 32; // session-এর চেয়ে সামান্য বেশি, যাতে স্টক আটকে থাকে

const isStripeError = (error) =>
  typeof error?.type === "string" && error.type.startsWith("Stripe");

// POST /api/payments/checkout-session  { bookingId }
export const createCheckoutSession = async (req, res, next) => {
  try {
    const _id = parseId(req.body?.bookingId ?? "");
    if (!_id) throw httpError(404, "Booking not found");

    const { bookings } = await getCollections();
    const booking = await bookings.findOne({
      _id,
      customerEmail: req.user.email,
    });
    if (!booking) throw httpError(404, "Booking not found");

    if (booking.paymentStatus === "paid") {
      throw httpError(409, "This booking is already paid");
    }
    if (booking.bookingStatus !== "pending") {
      throw httpError(409, "This booking can no longer be paid");
    }
    const now = new Date();
    if (booking.holdExpiresAt && booking.holdExpiresAt <= now) {
      throw httpError(409, "Your booking hold has expired. Please book again.");
    }

    const amount = toMinorUnits(booking.totalAmount);
    if (amount > MAX_MINOR_UNITS) {
      throw httpError(400, "Booking amount is too large for online payment");
    }

    const frontend = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
    const bookingId = booking._id.toString();

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: booking.customerEmail,
      client_reference_id: bookingId,
      metadata: { bookingId },
      expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: PAYMENT_CURRENCY,
            unit_amount: amount,
            product_data: {
              name: booking.equipmentName,
              description: `${formatDateRange(booking.startDate, booking.endDate)} · Qty ${booking.quantity}`,
            },
          },
        },
      ],
      success_url: `${frontend}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontend}/payment/cancel`,
    });

    await bookings.updateOne(
      { _id },
      {
        $set: {
          stripeSessionId: session.id,
          holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES_ON_PAY * 60 * 1000),
          updatedAt: now,
        },
      }
    );

    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    if (isStripeError(error)) {
      console.error("Stripe error:", error.message);
      return res
        .status(502)
        .json({ success: false, message: `Payment provider error: ${error.message}` });
    }
    next(error);
  }
};

// POST /api/payments/confirm  { sessionId }
export const confirmPayment = async (req, res, next) => {
  try {
    const sessionId = req.body?.sessionId;
    if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
      throw httpError(400, "A valid session id is required");
    }

    let session;
    try {
      session = await getStripe().checkout.sessions.retrieve(sessionId);
    } catch (error) {
      if (error?.type === "StripeInvalidRequestError") {
        throw httpError(404, "Payment session not found");
      }
      throw error;
    }

    const { booking, alreadyPaid } = await fulfillCheckoutSession(session, {
      customerEmail: req.user.email,
    });

    res.json({
      success: true,
      alreadyPaid,
      data: serializeBooking(booking),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/payments/webhook (Stripe নিজে ডাকে; raw body লাগে)
export const handleStripeWebhook = async (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return res
      .status(500)
      .json({ success: false, message: "Webhook is not configured" });
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      secret
    );
  } catch (error) {
    console.error("Webhook signature verification failed:", error.message);
    return res.status(400).send("Webhook signature verification failed");
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      await fulfillCheckoutSession(event.data.object);
    }
    res.json({ received: true });
  } catch (error) {
    console.error("Webhook handling failed:", error.message);
    // আমাদের নিজস্ব 4xx হলে আবার চেষ্টার দরকার নেই; বাকিটায় Stripe retry করবে
    res.status(error.status ? 200 : 500).json({ received: false });
  }
};