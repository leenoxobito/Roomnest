import mongoose from "mongoose";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/AppError";
import Notification from "../models/Notification";

// GET /api/notifications
export const getNotifications = catchAsync(async (req, res) => {
  const userId = req.user!._id;

  const [items, unread] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({
      userId,
      isRead: false,
    }),
  ]);

  res.json({ items, unread });
});

// POST /api/notifications/:id/read
export const markNotificationRead = catchAsync(async (req, res) => {
  const id = req.params.id;

  if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid notification ID", 400);
  }

  const notification = await Notification.findOne({
    _id: id,
    userId: req.user!._id,
  });

  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  notification.isRead = true;
  await notification.save();

  res.json({ message: "Notification marked as read" });
});

// POST /api/notifications/read-all
export const markAllNotificationsRead = catchAsync(async (req, res) => {
  await Notification.updateMany(
    {
      userId: req.user!._id,
      isRead: false,
    },
    {
      $set: { isRead: true },
    },
  );

  res.json({ message: "All notifications marked as read" });
});
