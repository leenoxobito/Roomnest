import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth";
import {
  createBookingHandler,
  getBookings,
  cancelBookingHandler,
  acceptBooking,
  declineBooking,
} from "../controllers/booking.controller";

const router = Router();

router.use(protect);

router.post("/", restrictTo("student"), createBookingHandler);
router.get("/", restrictTo("student", "landlord"), getBookings);

router.post("/:id/cancel", restrictTo("student"), cancelBookingHandler);
router.post("/:id/accept", restrictTo("landlord"), acceptBooking);
router.post("/:id/decline", restrictTo("landlord"), declineBooking);

export default router;
