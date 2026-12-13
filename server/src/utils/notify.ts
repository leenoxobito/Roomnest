import mongoose from "mongoose";
import Notification from "../models/Notification";

type NotifyInput = {
  userId: mongoose.Types.ObjectId;
  type: string;
  message: string;
  link?: string;
  session?: mongoose.ClientSession;
};

const notify = async ({
  userId,
  type,
  message,
  link,
  session,
}: NotifyInput) => {
  const notification = {
    userId,
    type,
    message,
    link,
  };

  if (session) {
    const [created] = await Notification.create([notification], {
      session,
    });
    return created;
  }

  return Notification.create(notification);
};

export default notify;
