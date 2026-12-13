import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth";

import {
  getAdminStats,
  getAdminUsers,
  updateAdminUser,
  getAdminListings,
  updateAdminListing,
  getAdminReports,
  updateAdminReport,
} from "../controllers/admin.controller";

const router = Router();

// All admin endpoints require authentication and admin role.
router.use(protect, restrictTo("admin"));

router.get("/stats", getAdminStats);

router.get("/users", getAdminUsers);
router.patch("/users/:id", updateAdminUser);

router.get("/listings", getAdminListings);
router.patch("/listings/:id", updateAdminListing);

router.get("/reports", getAdminReports);
router.patch("/reports/:id", updateAdminReport);

export default router;
