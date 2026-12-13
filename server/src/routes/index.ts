import { Router } from "express";

import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import listingsRoutes from "./listings.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/listings", listingsRoutes);

export default router;
