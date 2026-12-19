import { Router } from "express";
import {
  createBooking,
  getMyBookings,
  getOwnerBookings,
} from "../controllers/bookings.controller.js";
import { verifyOwner} from "../middlewares/verifyRoles.js";

import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyRenter } from "../middlewares/verifyRoles.js";

const router = Router();

router.get("/my", verifyToken, verifyRenter, getMyBookings);
router.get("/owner", verifyToken, verifyOwner, getOwnerBookings);
router.post("/", verifyToken, verifyRenter, createBooking);

export default router;