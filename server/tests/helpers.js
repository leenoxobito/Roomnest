const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../src/app").default;
const User = require("../src/models/User").default;
const Listing = require("../src/models/Listing").default;
const { signAccessToken } = require("../src/utils/tokens");
const os = require("os");

function setupDb() {
  jest.setTimeout(30000);

  beforeAll(async () => {
    console.log("JEST: attempting MongoDB connection...");

    await mongoose.connect("mongodb://127.0.0.1:27017/roomnest_test", {
      serverSelectionTimeoutMS: 5000,
      runtimeAdapters: {
        os: os,
      },
    });

    console.log("JEST: MongoDB connected successfully");
  });

  afterEach(async () => {
    const collections = mongoose.connection.collections;

    await Promise.all(
      Object.values(collections).map((collection) => collection.deleteMany({})),
    );
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });
}

function api() {
  return request(app);
}

async function makeUser(role = "student", overrides = {}) {
  const { landlordApproved = true, ...userOverrides } = overrides;

  const isLandlord = role === "landlord";

  const user = await User.create({
    name: `Test ${role}`,
    email: `${role}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}@test.com`,
    passwordHash: await User.hashPassword("Passw0rd1"),
    role,
    isVerified: true,
    isApproved: isLandlord ? landlordApproved : true,
    ...(isLandlord
      ? {
          landlordApprovalStatus: landlordApproved ? "approved" : "pending",
        }
      : {}),
    status: "active",
    ...userOverrides,
  });

  const token = signAccessToken(user);

  return {
    user,
    auth: {
      Authorization: `Bearer ${token}`,
    },
  };
}

async function makeListing(landlordId, overrides = {}) {
  return Listing.create({
    landlordId,
    title: "Sunny single room",
    description: "A comfortable room for rent",
    rent: 9000,
    deposit: 9000,
    area: "Kirtipur",
    city: "Kathmandu",
    address: "Kirtipur, Kathmandu",
    roomType: "single",
    beds: 1,
    amenities: ["Wi-Fi"],
    photos: [],
    photoPublicIds: [],
    status: "published",
    ...overrides,
  });
}

module.exports = {
  api,
  setupDb,
  makeUser,
  makeListing,
};
