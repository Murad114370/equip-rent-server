import { getCollections } from "../config/db.js";
import { serializeEquipment } from "../utils/serialize.js";
import { parseId } from "../utils/parseId.js";

// একই equipment দুইবার favorite হওয়া আটকাতে unique index (একবারই তৈরি হয়)
let indexReady = null;
const ensureIndex = (favorites) => {
  if (!indexReady) {
    indexReady = favorites
      .createIndex({ customerEmail: 1, equipmentId: 1 }, { unique: true })
      .catch((error) => {
        indexReady = null;
        throw error;
      });
  }
  return indexReady;
};

// GET /api/favorites (Customer: নিজের favorite তালিকা)
export const getMyFavorites = async (req, res, next) => {
  try {
    const { favorites } = await getCollections();

    const rows = await favorites
      .aggregate([
        { $match: { customerEmail: req.user.email } },
        { $sort: { createdAt: -1 } },
        {
          $addFields: {
            equipmentObjectId: {
              $convert: {
                input: "$equipmentId",
                to: "objectId",
                onError: null,
                onNull: null,
              },
            },
          },
        },
        {
          $lookup: {
            from: "equipment",
            localField: "equipmentObjectId",
            foreignField: "_id",
            as: "equipment",
          },
        },
        { $unwind: "$equipment" },
        // পরে reject হওয়া equipment তালিকায় দেখাব না
        { $match: { "equipment.status": "approved" } },
        {
          $project: {
            createdAt: 1,
            equipment: {
              _id: 1,
              name: 1,
              category: 1,
              location: 1,
              rentalPrice: 1,
              rentalType: 1,
              availableQuantity: 1,
              image: 1,
              status: 1,
            },
          },
        },
      ])
      .toArray();

    res.json({
      success: true,
      count: rows.length,
      data: rows.map(({ equipment, createdAt }) => ({
        ...serializeEquipment(equipment),
        favoritedAt: createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/favorites/check/:equipmentId
export const checkFavorite = async (req, res, next) => {
  try {
    if (!parseId(req.params.equipmentId)) {
      return res.json({ success: true, isFavorite: false });
    }

    const { favorites } = await getCollections();
    const found = await favorites.findOne(
      {
        customerEmail: req.user.email,
        equipmentId: req.params.equipmentId,
      },
      { projection: { _id: 1 } }
    );

    res.json({ success: true, isFavorite: Boolean(found) });
  } catch (error) {
    next(error);
  }
};

// POST /api/favorites/:equipmentId
export const addFavorite = async (req, res, next) => {
  try {
    const _id = parseId(req.params.equipmentId);
    if (!_id) {
      return res
        .status(404)
        .json({ success: false, message: "Equipment not found" });
    }

    const { equipment, favorites } = await getCollections();

    const item = await equipment.findOne(
      { _id, status: "approved" },
      { projection: { _id: 1 } }
    );
    if (!item) {
      return res
        .status(404)
        .json({ success: false, message: "Equipment not found" });
    }

    await ensureIndex(favorites);

    try {
      await favorites.updateOne(
        {
          customerEmail: req.user.email,
          equipmentId: req.params.equipmentId,
        },
        { $setOnInsert: { createdAt: new Date() } },
        { upsert: true }
      );
    } catch (error) {
      // দুটো request একসাথে এলে duplicate error: ফলাফল একই, তাই সফল ধরি
      if (error?.code !== 11000) throw error;
    }

    res.status(201).json({
      success: true,
      message: "Added to favorites",
      isFavorite: true,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/favorites/:equipmentId
export const removeFavorite = async (req, res, next) => {
  try {
    const { favorites } = await getCollections();

    await favorites.deleteOne({
      customerEmail: req.user.email,
      equipmentId: req.params.equipmentId,
    });

    res.json({
      success: true,
      message: "Removed from favorites",
      isFavorite: false,
    });
  } catch (error) {
    next(error);
  }
};