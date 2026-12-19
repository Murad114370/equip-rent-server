import { Router } from "express";
import {
  confirmPayment,
  createCheckoutSession,
} from "../controllers/payments.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyRenter } from "../middlewares/verifyRoles.js";

const router = Router();

// শুধু Customer পেমেন্ট শুরু ও নিশ্চিত করতে পারবে
router.use(verifyToken, verifyRenter);

router.post("/checkout-session", createCheckoutSession);
router.post("/confirm", confirmPayment);

export default router;