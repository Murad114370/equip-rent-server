import { Router } from "express";
import {
  createEquipment,
  deleteEquipment,
  getEquipmentById,
  getMyEquipment,
  getMyEquipmentById,
  updateEquipment,
} from "../controllers/equipment.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyOwner } from "../middlewares/verifyRoles.js";

const router = Router();

// গুরুত্বপূর্ণ: স্থির পাথ (/my, পরে /featured) সবসময় /:id-এর আগে বসবে
router.get("/my", verifyToken, verifyOwner, getMyEquipment);
router.get("/my/:id", verifyToken, verifyOwner, getMyEquipmentById);

router.post("/", verifyToken, verifyOwner, createEquipment);

router.get("/:id", verifyToken, getEquipmentById);
router.put("/:id", verifyToken, verifyOwner, updateEquipment);
router.delete("/:id", verifyToken, verifyOwner, deleteEquipment);

export default router;