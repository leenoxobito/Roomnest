import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth";
import { getLandlordStats } from "../controllers/landlord.controller";

const router = Router();

router.use(protect, restrictTo("landlord"));

router.get("/stats", getLandlordStats);

export default router;
