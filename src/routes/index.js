import { Router } from "express";
import healthRoutes from "./health.routes.js";

const router = Router();

router.use("/health", healthRoutes);
// পরে: router.use("/equipment", equipmentRoutes); ইত্যাদি

export default router;