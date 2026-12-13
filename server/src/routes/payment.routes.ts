import { Router } from "express";
import { protect, restrictTo } from "../middleware/auth";

import {
  getPaymentConfig,
  getPayments,
  initiatePayment,
  verifyPayment,
  completeMockPayment,
  getMockPayment,
} from "../controllers/payment.controller";

const router = Router();

router.use(protect);

router.get("/config", getPaymentConfig);

router.get("/", restrictTo("student", "landlord"), getPayments);

router.post("/khalti/initiate", restrictTo("student"), initiatePayment);

router.post("/khalti/verify", restrictTo("student"), verifyPayment);

router.post("/mock/complete", restrictTo("student"), completeMockPayment);

router.get("/mock/:pidx", restrictTo("student"), getMockPayment);

export default router;
