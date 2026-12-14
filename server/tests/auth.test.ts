process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/roomnest_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.CLIENT_URL = "http://localhost:5173";

import request from "supertest";
import mongoose from "mongoose";
import os from "os";
import app from "../src/app";
import User from "../src/models/User";

const student = {
  name: "Test Student",
  email: "student@test.com",
  password: "Passw0rd1",
  role: "student" as const,
};

beforeAll(async () => {
  jest.setTimeout(30000);

  await mongoose.connect("mongodb://127.0.0.1:27017/roomnest_test", {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: { os },
  });
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe("Authentication API", () => {
  it("should register a student successfully", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(student);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe(student.email);
  });

  it("should reject registration with an existing email", async () => {
    await request(app).post("/api/auth/register").send(student);

    const response = await request(app)
      .post("/api/auth/register")
      .send(student);

    expect(response.status).toBe(409);
  });
});
