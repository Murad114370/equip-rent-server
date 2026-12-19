import { getCollections } from "../config/db.js";
import { serializeEquipment } from "../utils/serialize.js";
import { validateEquipmentInput } from "../utils/validateEquipment.js";
import { parseId } from "../utils/parseId.js";
import {
  activeBookingFilter,
  getPeakForRange,
  getReservedPeak,
} from "../utils/availability.js";
import { DAY_MS, MAX_RENTAL_DAYS, parseDateOnly } from "../utils/pricing.js";

const FEATURED_LIMIT = 6;

// কার্ডে যা লাগে শুধু তা-ই পাঠাই, response ছোট থাকে
const FEATURED_PROJECTION = {
  name: 1,
  category: 1,
  location: 1,
  rentalPrice: 1,
  rentalType: 1,
  availableQuantity: 1,
  image: 1,
  status: 1,
};

const notFound = (res) =>
  res.status(404).json({ success: false, message: "Equipment not found" });

// POST /api/equipment (শুধু Owner)
export const createEquipment = async (req, res, next) => {
  try {
    const { errors, data } = validateEquipmentInput(req.body);
    if (errors.length > 0) {
      return res
        .status(400)
        .json({ success: false, message: "Validation failed", errors });
    }

    const { equipment } = await getCollections();
    const now = new Date();

    const doc = {
      ...data,
      status: "pending", // সবসময় pending, Admin approve করবে
      owner: {
        name: req.user.name,
        email: req.user.email,
        image: req.user.image,
      },
      createdAt: now,
      updatedAt: now,
    };

    const result = await equipment.insertOne(doc);

    res.status(201).json({
      success: true,
      message: "Equipment submitted for approval",
      data: serializeEquipment({ _id: result.insertedId, ...doc }),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/equipment/:id (লগইন করা যে কেউ)
// approved হলে সবাই দেখতে পারে; pending/rejected শুধু মালিক ও Admin
export const getEquipmentById = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { equipment, bookings } = await getCollections();
    const item = await equipment.findOne({ _id });

    const canView =
      item &&
      (item.status === "approved" ||
        item.owner?.email === req.user.email ||
        req.user.role === "admin");
    if (!canView) return notFound(res);

    const reserved = await getReservedPeak(bookings, req.params.id);

    res.json({
      success: true,
      data: {
        ...serializeEquipment(item),
        availability: {
          stock: item.availableQuantity,
          reserved,
          available: Math.max(0, item.availableQuantity - reserved),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/equipment/my/:id (শুধু Owner: নিজের একটা equipment, edit পেজের জন্য)
export const getMyEquipmentById = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { equipment } = await getCollections();
    const item = await equipment.findOne({
      _id,
      "owner.email": req.user.email,
    });
    if (!item) return notFound(res);

    res.json({ success: true, data: serializeEquipment(item) });
  } catch (error) {
    next(error);
  }
};

// GET /api/equipment/:id (লগইন করা যে কেউ)
// approved হলে সবাই দেখতে পারে; pending/rejected শুধু মালিক ও Admin
export const getEquipmentById = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { equipment } = await getCollections();
    const item = await equipment.findOne({ _id });

    const canView =
      item &&
      (item.status === "approved" ||
        item.owner?.email === req.user.email ||
        req.user.role === "admin");
    if (!canView) return notFound(res);

    res.json({ success: true, data: serializeEquipment(item) });
  } catch (error) {
    next(error);
  }
};

// PUT /api/equipment/:id (শুধু Owner, শুধু নিজের equipment)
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
    const filter = { _id, "owner.email": req.user.email };

    const existing = await equipment.findOne(filter, {
      projection: { status: 1 },
    });
    if (!existing) return notFound(res);

    // rejected হলে আবার পর্যালোচনার জন্য pending, বাকি ক্ষেত্রে status অপরিবর্তিত
    const status = existing.status === "rejected" ? "pending" : existing.status;

    const updated = await equipment.findOneAndUpdate(
      filter,
      { $set: { ...data, status, updatedAt: new Date() } },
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

// DELETE /api/equipment/:id (শুধু Owner, শুধু নিজের equipment)
export const deleteEquipment = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const { equipment, bookings, favorites } = await getCollections();

    const existing = await equipment.findOne(
      { _id, "owner.email": req.user.email },
      { projection: { _id: 1 } }
    );
    if (!existing) return notFound(res);

    // চলমান booking থাকলে মোছা যাবে না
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

// GET /api/equipment/featured (সবার জন্য খোলা)
// অ্যাসাইনমেন্টের শর্ত: ৬টা approved equipment, MongoDB limit দিয়ে
export const getFeaturedEquipment = async (req, res, next) => {
  try {
    const { equipment } = await getCollections();

    const items = await equipment
      .find({ status: "approved" }, { projection: FEATURED_PROJECTION })
      .sort({ createdAt: -1 })
      .limit(FEATURED_LIMIT)
      .toArray();

    res.json({
      success: true,
      count: items.length,
      data: items.map(serializeEquipment),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/equipment/:id/availability?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
export const getEquipmentAvailability = async (req, res, next) => {
  try {
    const _id = parseId(req.params.id);
    if (!_id) return notFound(res);

    const start = parseDateOnly(req.query.startDate);
    const end = parseDateOnly(req.query.endDate);
    if (!start || !end || end < start) {
      return res.status(400).json({
        success: false,
        message: "Valid startDate and endDate are required",
      });
    }
    if ((end - start) / DAY_MS > MAX_RENTAL_DAYS) {
      return res.status(400).json({
        success: false,
        message: `Date range cannot exceed ${MAX_RENTAL_DAYS} days`,
      });
    }

    const { equipment, bookings } = await getCollections();
    const item = await equipment.findOne(
      { _id, status: "approved" },
      { projection: { availableQuantity: 1 } }
    );
    if (!item) return notFound(res);

    const reserved = await getPeakForRange(bookings, req.params.id, start, end);

    res.json({
      success: true,
      data: {
        stock: item.availableQuantity,
        reserved,
        available: Math.max(0, item.availableQuantity - reserved),
      },
    });
  } catch (error) {
    next(error);
  }
};