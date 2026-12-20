import { Router } from "express";
import {
  createEquipment,
  deleteEquipment,
  getEquipmentById,
  getFeaturedEquipment,
  getMyEquipment,
  getMyEquipmentById,
  updateEquipment,
  getEquipmentAvailability,
  getAllEquipment,
  getCategoryCounts,
  getTrustedOwners,
} from "../controllers/equipment.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyOwner } from "../middlewares/verifyRoles.js";

const router = Router();

// স্থির পাথগুলো সবসময় /:id-এর আগে
// Public: সব approved equipment (search, filter, sort, pagination)
router.get("/", getAllEquipment);
router.get("/featured", getFeaturedEquipment); // public, কোনো টোকেন লাগে না
router.get("/categories", getCategoryCounts);
router.get("/owners", getTrustedOwners);

router.get("/my", verifyToken, verifyOwner, getMyEquipment);
router.get("/my/:id", verifyToken, verifyOwner, getMyEquipmentById);

router.post("/", verifyToken, verifyOwner, createEquipment);

router.get("/:id", verifyToken, getEquipmentById);
router.get("/:id/availability", verifyToken, getEquipmentAvailability);
router.put("/:id", verifyToken, verifyOwner, updateEquipment);
router.delete("/:id", verifyToken, verifyOwner, deleteEquipment);

export default router;
