import { Router } from "express";
import {
  createEquipment,
  getMyEquipment,
} from "../controllers/equipment.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyOwner } from "../middlewares/verifyRoles.js";

const router = Router();

// স্থির পাথ (/my, /featured) সবসময় /:id-এর আগে বসাবেন
router.get("/my", verifyToken, verifyOwner, getMyEquipment);
router.post("/", verifyToken, verifyOwner, createEquipment);

export default router;