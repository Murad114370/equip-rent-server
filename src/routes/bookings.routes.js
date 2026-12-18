import { Router } from "express";
import { createBooking } from "../controllers/bookings.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyRenter } from "../middlewares/verifyRoles.js";

const router = Router();

router.post("/", verifyToken, verifyRenter, createBooking);

export default router;