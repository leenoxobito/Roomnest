import { Router } from "express";
import { protect } from "../middleware/auth";

import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/notification.controller";

const router = Router();

router.use(protect);

router.get("/", getNotifications);
router.post("/read-all", markAllNotificationsRead);
router.post("/:id/read", markNotificationRead);

export default router;
