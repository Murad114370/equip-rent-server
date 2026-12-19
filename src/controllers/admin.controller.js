import { getCollections } from "../config/db.js";
import { serializeEquipment } from "../utils/serialize.js";
import { validateEquipmentInput } from "../utils/validateEquipment.js";
import { parseId } from "../utils/parseId.js";
import { activeBookingFilter } from "../utils/availability.js";
import { getStripe } from "../config/stripe.js";
import { httpError } from "../utils/httpError.js";
import { buildPagination, parsePaging } from "../utils/pagination.js";
import {
  CANCELLABLE_STATUSES,
  getDisplayStatus,
  serializeBookingForStaff,
} from "../utils/bookingStatus.js";


const STATUSES = ["pending", "approved", "rejected"];
const REVIEW_STATUSES = ["approved", "rejected"];

const notFound = (res) =>
  res.status(404).json({ success: false, message: "Equipment not found" });

// GET /api/admin/equipment?status=pending (status ঐচ্ছিক)
export const getAllEquipment = async (req, res, next) => {
  try {
    const { equipment } = await getCollections();
    const filter = STATUSES.includes(req.query.status)
      ? { status: req.query.status }
      : {};

    const items = await equipment.find(filter).sort({ createdAt: -1 }).toArray();

    res.json({
      success: true,
      count: items.length,
      data: items.map(serializeEquipment),
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/equipment/:id/status  { "status": "approved" | "rejected" }
export const updateEquipmentStatus = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const status = req.body?.status;
    if (!REVIEW_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'approved' or 'rejected'",
      });
    }

    const { equipment } = await getCollections();
    const updated = await equipment.findOneAndUpdate(
      { _id },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!updated) return notFound(res);

    res.json({
      success: true,
      message: `Equipment ${status}`,
      data: serializeEquipment(updated),
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/admin/equipment/:id (যেকোনো equipment, status অপরিবর্তিত)
export const updateEquipment = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { errors, data } = validateEquipmentInput(req.body);
    if (errors.length > 0) {
      return res
        .status(400)
        .json({ success: false, message: "Validation failed", errors });
    }

    const { equipment } = await getCollections();
    const updated = await equipment.findOneAndUpdate(
      { _id },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!updated) return notFound(res);

    res.json({
      success: true,
      message: "Equipment updated successfully",
      data: serializeEquipment(updated),
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/equipment/:id
export const deleteEquipment = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { equipment, bookings, favorites } = await getCollections();

    const existing = await equipment.findOne({ _id }, { projection: { _id: 1 } });
    if (!existing) return notFound(res);

       const activeBookings = await bookings.countDocuments({
      equipmentId: req.params.id,
      ...activeBookingFilter(),
    });
    if (activeBookings > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete equipment that has active bookings",
      });
    }

    await equipment.deleteOne({ _id });
    await favorites.deleteMany({ equipmentId: req.params.id });

    res.json({ success: true, message: "Equipment deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isStripeError = (error) =>
  typeof error?.type === "string" && error.type.startsWith("Stripe");

// GET /api/admin/bookings?page=1&limit=10&search=...
export const getAllBookings = async (req, res, next) => {
  try {
    const { page, limit } = parsePaging(req.query);
    const { bookings } = await getCollections();

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 60)
        : "";

    const filter = search
      ? {
          $or: [
            "equipmentName",
            "customerName",
            "customerEmail",
            "ownerName",
            "ownerEmail",
          ].map((field) => ({
            [field]: { $regex: escapeRegex(search), $options: "i" },
          })),
        }
      : {};

    const [total, rows] = await Promise.all([
      bookings.countDocuments(filter),
      bookings
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    const now = new Date();

    res.json({
      success: true,
      data: rows.map((row) => serializeBookingForStaff(row, now)),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/bookings/:id/cancel
// paid হলে Stripe-এ refund, unpaid হলে শুধু cancel
export const cancelBooking = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) throw httpError(404, "Booking not found");

    const { bookings, payments } = await getCollections();
    const booking = await bookings.findOne({ _id });
    if (!booking) throw httpError(404, "Booking not found");

    const now = new Date();
    const displayStatus = getDisplayStatus(booking, now);
    if (!CANCELLABLE_STATUSES.includes(displayStatus)) {
      throw httpError(409, `A ${displayStatus} booking cannot be cancelled`);
    }

    const changes = {
      bookingStatus: "cancelled",
      cancelledAt: now,
      cancelledBy: req.user.email,
      updatedAt: now,
    };
    let message;

    if (booking.paymentStatus === "paid") {
      const payment = await payments.findOne({ bookingId: req.params.id });
      if (!payment?.transactionId?.startsWith("pi_")) {
        throw httpError(409, "No refundable Stripe payment found for this booking");
      }

      try {
        await getStripe().refunds.create(
          { payment_intent: payment.transactionId },
          { idempotencyKey: `refund-${req.params.id}` }
        );
      } catch (error) {
        // আগেই refund হয়ে থাকলে আবার চেষ্টা বাধা নয়
        if (error?.code !== "charge_already_refunded") throw error;
      }

      await payments.updateOne(
        { _id: payment._id },
        { $set: { status: "refunded", refundedAt: now } }
      );
      changes.paymentStatus = "refunded";
      message = "Booking cancelled and payment refunded";
    } else {
      // খোলা Stripe session থাকলে বন্ধ করি, যাতে পরে কেউ পেমেন্ট না করে
      if (booking.stripeSessionId) {
        try {
          await getStripe().checkout.sessions.expire(booking.stripeSessionId);
        } catch {
          // আগেই শেষ বা মেয়াদোত্তীর্ণ হয়ে থাকলে সমস্যা নেই
        }
      }
      changes.paymentStatus = "failed";
      message = "Booking cancelled";
    }

    const updated = await bookings.findOneAndUpdate(
      { _id, bookingStatus: { $in: ["pending", "confirmed"] } },
      { $set: changes, $unset: { holdExpiresAt: "" } },
      { returnDocument: "after" }
    );
    if (!updated) throw httpError(409, "This booking was already updated");

    res.json({
      success: true,
      message,
      data: serializeBookingForStaff(updated, now),
    });
  } catch (error) {
    if (isStripeError(error)) {
      console.error("Stripe error:", error.message);
      return res.status(502).json({
        success: false,
        message: `Payment provider error: ${error.message}`,
      });
    }
    next(error);
  }
};