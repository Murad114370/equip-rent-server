import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authCheckRoutes from "./authCheck.routes.js";


const router = Router();

router.use("/health", healthRoutes);
router.use("/auth-check", authCheckRoutes); // টেস্ট শেষে মুছে ফেলবেন

// পরে: router.use("/equipment", equipmentRoutes); ইত্যাদি

export default router;