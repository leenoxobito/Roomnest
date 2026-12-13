import { Router } from "express";

import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import listingsRoutes from "./listings.routes";
import adminRoutes from "./admin.routes";
import notificationRoutes from "./notification.routes";
import landlordRoutes from "./landlord.routes";
import bookingRoutes from "./booking.routes";
import paymentRoutes from "./payment.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/listings", listingsRoutes);
router.use("/admin", adminRoutes);
router.use("/notifications", notificationRoutes);
router.use("/landlord", landlordRoutes);
router.use("/bookings", bookingRoutes);
router.use("/payments", paymentRoutes);

export default router;
