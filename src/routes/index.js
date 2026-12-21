import { Router } from "express";
import healthRoutes from "./health.routes.js";
import equipmentRoutes from "./equipment.routes.js";
import adminRoutes from "./admin.routes.js";
import favoritesRoutes from "./favorites.routes.js";
import bookingsRoutes from "./bookings.routes.js";
import paymentsRoutes from "./payments.routes.js";
import analyticsRoutes from "./analytics.routes.js";
import contactRoutes from "./contact.routes.js"






// import authCheckRoutes from "./authCheck.routes.js";


const router = Router();

router.use("/health", healthRoutes);
router.use("/equipment", equipmentRoutes);
router.use("/admin", adminRoutes);
router.use("/favorites", favoritesRoutes);
router.use("/bookings", bookingsRoutes);
router.use("/payments", paymentsRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/contact", contactRoutes)
// router.use("/auth-check", authCheckRoutes); // টেস্ট শেষে মুছে ফেলবেন

// পরে: router.use("/equipment", equipmentRoutes); ইত্যাদি

export default router;