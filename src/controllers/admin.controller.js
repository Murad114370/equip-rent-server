import { getCollections } from "../config/db.js";
import { serializeEquipment } from "../utils/serialize.js";
import { validateEquipmentInput } from "../utils/validateEquipment.js";
import { parseId } from "../utils/parseId.js";
import { activeBookingFilter } from "../utils/availability.js";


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