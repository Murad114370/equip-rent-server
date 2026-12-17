import { Router } from "express";
import {
  addFavorite,
  checkFavorite,
  getMyFavorites,
  removeFavorite,
} from "../controllers/favorites.controller.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyRenter } from "../middlewares/verifyRoles.js";

const router = Router();

// এই router-এর সব route শুধু Customer-এর
router.use(verifyToken, verifyRenter);

router.get("/", getMyFavorites);
router.get("/check/:equipmentId", checkFavorite);
router.post("/:equipmentId", addFavorite);
router.delete("/:equipmentId", removeFavorite);

export default router;