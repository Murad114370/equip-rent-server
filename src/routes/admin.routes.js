import { Router } from "express";
import {
  deleteEquipment,
  getAllEquipment,
  updateEquipment,
  updateEquipmentStatus,
  getAllBookings,
  cancelBooking,
} from "../controllers/admin.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyAdmin } from "../middlewares/verifyRoles.js";
import {
  getAllUsers,
  updateUserRole,
} from "../controllers/adminUsers.controller.js";

const router = Router();

// এই router-এর সব route শুধু Admin-এর
router.use(verifyToken, verifyAdmin);

router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);
router.get("/bookings", getAllBookings);
router.patch("/bookings/:id/cancel", cancelBooking);
router.get("/equipment", getAllEquipment);
router.patch("/equipment/:id/status", updateEquipmentStatus);
router.put("/equipment/:id", updateEquipment);
router.delete("/equipment/:id", deleteEquipment);

export default router;