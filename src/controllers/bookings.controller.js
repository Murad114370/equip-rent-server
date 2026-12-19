import { getCollections } from "../config/db.js";
import { parseId } from "../utils/parseId.js";
import { serializeBooking } from "../utils/serialize.js";
import { validateBookingInput } from "../utils/validateBooking.js";
import { calculateRental } from "../utils/pricing.js";
import {
  activeBookingFilter,
  HOLD_MINUTES,
  peakUsage,
} from "../utils/availability.js";
import { serializeBookingForStaff, serializeBookingListItem } from "../utils/bookingStatus.js";
import { buildPagination, parsePaging } from "../utils/pagination.js";


// বারবার index বানানো এড়াতে একবারই চালাই
let indexesReady = null;
const ensureIndexes = (bookings) => {
  if (!indexesReady) {
    indexesReady = Promise.all([
      bookings.createIndex({ equipmentId: 1, startDate: 1, endDate: 1 }),
      bookings.createIndex({ customerEmail: 1, createdAt: -1 }),
      bookings.createIndex({ ownerEmail: 1, createdAt: -1 }),
    ]).catch((error) => {
      indexesReady = null;
      throw error;
    });
  }
  return indexesReady;
};

// POST /api/bookings (শুধু Customer)
export const createBooking = async (req, res, next) => {
  try {
    const { errors, data } = validateBookingInput(req.body);
    if (errors.length > 0) {
      return res
        .status(400)
        .json({ success: false, message: "Validation failed", errors });
    }

    const { equipment, bookings } = await getCollections();
    await ensureIndexes(bookings);

    const _id = parseId(data.equipmentId);
    const item = _id
      ? await equipment.findOne({ _id, status: "approved" })
      : null;
    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found or not available for rent",
      });
    }

    const now = new Date();

    // নির্বাচিত তারিখের সাথে মিলে যাওয়া চলমান booking গুলো
    const overlapping = await bookings
      .find(
        {
          equipmentId: data.equipmentId,
          startDate: { $lte: data.endDate },
          endDate: { $gte: data.startDate },
          ...activeBookingFilter(now),
        },
        { projection: { quantity: 1, startDate: 1, endDate: 1 } }
      )
      .toArray();

    const peak = peakUsage(overlapping, data.startDate, data.endDate);
    const free = item.availableQuantity - peak;

    if (data.quantity > free) {
      return res.status(409).json({
        success: false,
        message:
          free <= 0
            ? "This equipment is fully booked for the selected dates"
            : `Only ${free} unit(s) available for the selected dates`,
      });
    }

    // দাম সবসময় সার্ভারে হিসাব, ব্রাউজারের পাঠানো দাম মানি না
    const { days, units, totalAmount } = calculateRental({
      startDate: data.startDate,
      endDate: data.endDate,
      rentalType: item.rentalType,
      rentalPrice: item.rentalPrice,
      quantity: data.quantity,
    });

    const doc = {
      equipmentId: data.equipmentId,
      equipmentName: item.name,
      equipmentImage: item.image ?? null,
      customerName: req.user.name,
      customerEmail: req.user.email,
      ownerName: item.owner?.name ?? "",
      ownerEmail: item.owner?.email ?? "",
      startDate: data.startDate,
      endDate: data.endDate,
      quantity: data.quantity,
      rentalType: item.rentalType,
      unitPrice: item.rentalPrice,
      days,
      units,
      totalAmount,
      contactNumber: data.contactNumber,
      deliveryAddress: data.deliveryAddress,
      notes: data.notes,
      paymentStatus: "pending",
      bookingStatus: "pending",
      holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    };

    const result = await bookings.insertOne(doc);

    res.status(201).json({
      success: true,
      message: "Booking created",
      data: serializeBooking({ _id: result.insertedId, ...doc }),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/bookings/my?page=1&limit=10 (শুধু Customer: নিজের booking)
export const getMyBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

    const { bookings } = await getCollections();
    await ensureIndexes(bookings);

    const filter = { customerEmail: req.user.email };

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
      data: rows.map((row) => serializeBookingListItem(row, now)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/bookings/owner?page=1&limit=10 (শুধু Owner: নিজের equipment-এর booking)
export const getOwnerBookings = async (req, res, next) => {
  try {
    const { page, limit } = parsePaging(req.query);
    const { bookings } = await getCollections();
    await ensureIndexes(bookings);

    const now = new Date();
    const filter = {
      ownerEmail: req.user.email,
      // পেমেন্ট না করে মেয়াদ ফুরানো booking Owner-কে দেখাই না
      $nor: [{ bookingStatus: "pending", holdExpiresAt: { $lte: now } }],
    };

    const [total, rows] = await Promise.all([
      bookings.countDocuments(filter),
      bookings
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.json({
      success: true,
      data: rows.map((row) => serializeBookingForStaff(row, now)),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
};