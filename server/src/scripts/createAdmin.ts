import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import User from "../models/User";

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI!);

    const email = "admin@roomnest.com";
    const existingAdmin = await User.findOne({ email });

    if (existingAdmin) {
      console.log("Admin account already exists.");
      return;
    }

    const password = process.env.ADMIN_PASSWORD;

    if (!password || password.length < 8) {
      throw new Error("Provide ADMIN_PASSWORD with at least 8 characters.");
    }

    const admin = await User.create({
      name: "RoomNest Admin",
      email,
      passwordHash: await User.hashPassword(password),
      role: "admin",
      isVerified: true,
      isApproved: true,
    });

    console.log("Admin account created successfully.");
    console.log("Admin ID:", admin._id.toString());
    console.log("Email:", admin.email);
    console.log("Role:", admin.role);
  } catch (error) {
    console.error("Admin creation failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
