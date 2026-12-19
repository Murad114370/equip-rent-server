import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { httpError } from "../utils/httpError.js";
import { buildPagination, parsePaging } from "../utils/pagination.js";

const ROLES = ["customer", "owner", "admin"];

const PROJECTION = { name: 1, email: 1, image: 1, role: 1, createdAt: 1 };

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeUser = (doc, selfEmail) => ({
  id: doc._id.toString(),
  name: doc.name,
  email: doc.email,
  image: doc.image ?? null,
  role: ROLES.includes(doc.role) ? doc.role : "customer",
  createdAt: doc.createdAt,
  isSelf: doc.email === selfEmail,
});

// GET /api/admin/users?page=1&limit=10&search=...&role=owner
export const getAllUsers = async (req, res, next) => {
  try {
    const { page, limit } = parsePaging(req.query);
    const { users } = await getCollections();

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 60)
        : "";
    const role = ROLES.includes(req.query.role) ? req.query.role : null;

    const conditions = [];
    if (search) {
      const regex = { $regex: escapeRegex(search), $options: "i" };
      conditions.push({ $or: [{ name: regex }, { email: regex }] });
    }
    if (role === "customer") {
      // role ফিল্ড না থাকা পুরনো user-ও Customer
      conditions.push({
        $or: [{ role: "customer" }, { role: { $exists: false } }],
      });
    } else if (role) {
      conditions.push({ role });
    }
    const filter = conditions.length ? { $and: conditions } : {};

    const [total, rows] = await Promise.all([
      users.countDocuments(filter),
      users
        .find(filter, { projection: PROJECTION })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.json({
      success: true,
      data: rows.map((row) => serializeUser(row, req.user.email)),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/users/:id/role  { "role": "customer" | "owner" | "admin" }
export const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const role = req.body?.role;

    if (!ROLES.includes(role)) {
      throw httpError(400, "Role must be customer, owner or admin");
    }
    if (!/^[a-f\d]{24}$/i.test(id)) throw httpError(404, "User not found");

    const { users } = await getCollections();
    // Better Auth-এর _id ObjectId বা string, দুটোই মেলাই
    const filter = { _id: { $in: [new ObjectId(id), id] } };

    const target = await users.findOne(filter, {
      projection: { email: 1 },
    });
    if (!target) throw httpError(404, "User not found");

    if (target.email === req.user.email) {
      throw httpError(403, "You cannot change your own role");
    }

    const updated = await users.findOneAndUpdate(
      filter,
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: "after", projection: PROJECTION }
    );
    if (!updated) throw httpError(404, "User not found");

    res.json({
      success: true,
      message: `Role updated to ${role}`,
      data: serializeUser(updated, req.user.email),
    });
  } catch (error) {
    next(error);
  }
};