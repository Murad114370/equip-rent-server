import { Router } from "express";
import { getDb } from "../config/db.js";

const router = Router();

// GET /api/health: সার্ভার ও ডাটাবেস দুটোই ঠিক আছে কি না দেখায়
router.get("/", async (req, res, next) => {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });

    res.json({
      success: true,
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;