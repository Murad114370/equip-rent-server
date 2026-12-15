import { getCollections } from "../config/db.js";
import { serializeEquipment } from "../utils/serialize.js";
import { validateEquipmentInput } from "../utils/validateEquipment.js";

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

// GET /api/equipment/my (শুধু Owner: নিজের equipment)
export const getMyEquipment = async (req, res, next) => {
  try {
    const { equipment } = await getCollections();

    const items = await equipment
      .find({ "owner.email": req.user.email })
      .sort({ createdAt: -1 })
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