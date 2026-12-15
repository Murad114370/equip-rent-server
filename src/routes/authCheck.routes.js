import { Router } from "express";
import { verifyToken } from "../middlewares/verifyToken.js";
import {
  verifyAdmin,
  verifyOwner,
  verifyRenter,
} from "../middlewares/verifyRoles.js";

const router = Router();

router.get("/me", verifyToken, (req, res) => {
  res.json({ success: true, user: req.user });
});
router.get("/customer", verifyToken, verifyRenter, (req, res) => {
  res.json({ success: true, message: "Customer access granted" });
});
router.get("/owner", verifyToken, verifyOwner, (req, res) => {
  res.json({ success: true, message: "Owner access granted" });
});
router.get("/admin", verifyToken, verifyAdmin, (req, res) => {
  res.json({ success: true, message: "Admin access granted" });
});

export default router;