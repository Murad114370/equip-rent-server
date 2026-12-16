import { Router } from "express";
import {
  deleteEquipment,
  getAllEquipment,
  updateEquipment,
  updateEquipmentStatus,
} from "../controllers/admin.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyAdmin } from "../middlewares/verifyRoles.js";

const router = Router();

// এই router-এর সব route শুধু Admin-এর
router.use(verifyToken, verifyAdmin);

router.get("/equipment", getAllEquipment);
router.patch("/equipment/:id/status", updateEquipmentStatus);
router.put("/equipment/:id", updateEquipment);
router.delete("/equipment/:id", deleteEquipment);

export default router;