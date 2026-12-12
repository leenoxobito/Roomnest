// Demo data: 3 demo accounts, 200+ listings, and bookings/payments in every state.
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const {
  User,
  Listing,
  Booking,
  Payment,
  Review,
  Notification,
  Report,
} = require("./models");
const { addMonths } = require("./services/bookings");

const PASSWORD = "Password123";
const AREAS = [
  ["Baneshwor", 27.6915, 85.342],
  ["Kirtipur", 27.6782, 85.2775],
  ["Lalitpur", 27.671, 85.324],
  ["Thamel", 27.7154, 85.3123],
  ["Bhaktapur", 27.671, 85.4298],
  ["Koteshwor", 27.6789, 85.3494],
  ["Balkhu", 27.6848, 85.297],
  ["Chabahil", 27.7173, 85.3466],
  ["Maharajgunj", 27.7369, 85.33],
  ["Kalanki", 27.6933, 85.2817],
  ["Pulchowk", 27.6781, 85.3169],
  ["Dillibazar", 27.705, 85.326],
];
const TYPES = {
  single: [
    "Single room",
    "Bright single room",
    "Quiet single room",
    "Compact single room",
  ],
  shared: ["Shared room, 2 beds", "Shared room, 3 beds", "Twin sharing room"],
  studio: ["Studio flat", "Studio with kitchenette", "Furnished studio"],
  apartment: ["1BHK apartment", "2BHK flat for students", "Family-style flat"],
};
const AMENITIES = [
  "Wi-Fi",
  "Attached bath",
  "Hot water",
  "Kitchen access",
  "Parking",
  "Laundry",
  "Furnished",
  "Balcony",
  "Study desk",
  "Water tank",
  "CCTV",
  "Rooftop",
];
const RENT = {
  single: [6000, 12000],
  shared: [3500, 7000],
  studio: [11000, 20000],
  apartment: [18000, 35000],
};

// Deterministic pseudo-random so every seed produces the same data.
let s = 42;
const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => Math.round((a + rand() * (b - a)) / 500) * 500;
const photos = (i) =>
  [0, 1, 2].map((k) => `https://picsum.photos/seed/roomnest-${i}-${k}/900/600`);
const monthStart = (offset) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
};

async function seed() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const mk = (name, email, role, extra = {}) => ({
    name,
    email,
    role,
    passwordHash,
    isVerified: true,
    ...extra,
  });
  const [student, landlord, admin, l2, l3, pendingLandlord, ...others] =
    await User.create([
      mk("Student", "student@roomnest.test", "student", {
        phone: "9800000001",
      }),
      mk("Landlord", "landlord@roomnest.test", "landlord", {
        landlordApproved: true,
        phone: "9800000002",
      }),
      mk("Admin", "admin@roomnest.test", "admin"),
      mk("Sita Shrestha", "sita@roomnest.test", "landlord", {
        landlordApproved: true,
      }),
      mk("Ram Maharjan", "ram@roomnest.test", "landlord", {
        landlordApproved: true,
      }),
      mk("Hari Thapa", "hari@roomnest.test", "landlord"),
      mk("Anisha Karki", "anisha@roomnest.test", "student"),
      mk("Bibek Rai", "bibek@roomnest.test", "student"),
      mk("Pooja Gurung", "pooja@roomnest.test", "student"),
    ]);

  const listing = (i, landlordId, overrides = {}) => {
    const roomType = overrides.roomType || pick(Object.keys(TYPES));
    const [area, lat, lng] = pick(AREAS);
    const rent = between(...RENT[roomType]);
    return {
      landlordId,
      title: `${pick(TYPES[roomType])} in ${area}`,
      description: `A ${roomType} room in ${area}, close to public transport and colleges. Ideal for students.`,
      rent,
      deposit: rent,
      area,
      city:
        area === "Lalitpur" || area === "Pulchowk"
          ? "Lalitpur"
          : area === "Bhaktapur"
            ? "Bhaktapur"
            : "Kathmandu",
      address: `Ward ${1 + Math.floor(rand() * 30)}, ${area}`,
      lat: +(lat + (rand() - 0.5) * 0.01).toFixed(5),
      lng: +(lng + (rand() - 0.5) * 0.01).toFixed(5),
      roomType,
      beds: roomType === "shared" ? 2 + Math.floor(rand() * 2) : 1,
      amenities: AMENITIES.filter(() => rand() > 0.55),
      photos: photos(i),
      status: "published",
      createdAt: new Date(Date.now() - rand() * 150 * 864e5),
      ...overrides,
    };
  };

  // The demo landlord's rooms (match the proposal's dashboard mock-up).
  const [bright, shared, studio, cozy] = await Listing.create([
    listing(1, landlord._id, {
      title: "Bright single room, attached bath",
      roomType: "single",
      rent: 7500,
      deposit: 7500,
      area: "Baneshwor",
      amenities: ["Wi-Fi", "Attached bath", "Hot water", "Study desk"],
    }),
    listing(2, landlord._id, {
      title: "Shared room, 2 beds",
      roomType: "shared",
      rent: 4200,
      deposit: 4200,
      beds: 2,
      area: "Kirtipur",
    }),
    listing(3, landlord._id, {
      title: "Studio flat with kitchen",
      roomType: "studio",
      rent: 12000,
      deposit: 12000,
      area: "Lalitpur",
      amenities: ["Kitchen access", "Wi-Fi", "Furnished", "Balcony"],
    }),
    listing(4, landlord._id, {
      title: "Cozy room near campus",
      roomType: "single",
      rent: 8000,
      deposit: 8000,
      area: "Pulchowk",
      createdAt: new Date(),
    }),
  ]);
  await Listing.create([
    ...Array.from({ length: 200 }, (_, i) =>
      listing(i + 10, i % 2 ? l2._id : l3._id),
    ),
    listing(300, pendingLandlord._id, { status: "draft" }),
  ]);

  // Current bookings for the demo student.
  const booking = (stu, l, moveIn, months, status, extra = {}) => ({
    studentId: stu._id,
    landlordId: l.landlordId,
    listingId: l._id,
    moveIn,
    months,
    endDate: addMonths(moveIn, months),
    deposit: l.deposit,
    status,
    ...extra,
  });
  const [, , studioBooking] = await Booking.create([
    booking(student, bright, monthStart(2), 6, "accepted"),
    booking(
      student,
      shared,
      new Date(monthStart(2).getTime() + 14 * 864e5),
      3,
      "requested",
    ),
    booking(student, studio, monthStart(0), 12, "confirmed"),
    booking(others[0], bright, monthStart(1), 1, "requested", {
      note: "Starting my semester in Baneshwor.",
    }),
  ]);

  // Past one-month stays give the revenue/bookings charts six months of history.
  // Each room has at most one stay per month, so no two stays overlap.
  const HISTORY = {
    5: [cozy],
    4: [cozy, bright],
    3: [cozy, shared],
    2: [cozy, bright],
    1: [cozy, bright, shared],
  };
  const COMMENTS = [
    "Quiet and close to campus.",
    "Friendly landlord, reliable water.",
    "Great value for students.",
    "Clean room, good Wi-Fi.",
  ];
  const payments = [
    {
      b: studioBooking,
      paidAt: new Date(Math.max(monthStart(0), Date.now() - 2 * 864e5)),
    },
  ];
  let k = 0;
  for (const [i, rooms] of Object.entries(HISTORY)) {
    for (const room of rooms) {
      k += 1;
      const demoStay = Number(i) === 5; // left unreviewed so the demo student can leave a review
      const stu = demoStay ? student : others[k % others.length];
      const moveIn = new Date(monthStart(-i).getTime() + 4 * 864e5);
      const [b] = await Booking.create([
        booking(stu, room, moveIn, 1, "completed", {
          reviewed: !demoStay,
          createdAt: new Date(moveIn - 3 * 864e5),
        }),
      ]);
      payments.push({ b, paidAt: new Date(moveIn - 864e5) });
      if (!demoStay) {
        await Review.create({
          bookingId: b._id,
          studentId: stu._id,
          listingId: room._id,
          rating: 4 + (k % 2),
          comment: COMMENTS[k % 4],
        });
      }
    }
  }
  await Payment.create(
    payments.map(({ b, paidAt }, i) => ({
      bookingId: b._id,
      studentId: b.studentId,
      landlordId: b.landlordId,
      amount: b.deposit,
      providerRef: `seed_${i}_${b._id}`,
      transactionId: `seedtx_${i}`,
      status: "completed",
      paidAt,
    })),
  );
  for (const room of [cozy, bright, shared]) {
    const reviews = await Review.find({ listingId: room._id });
    await Listing.updateOne(
      { _id: room._id },
      {
        ratingCount: reviews.length,
        ratingAvg: reviews.reduce((a, r) => a + r.rating, 0) / reviews.length,
      },
    );
  }

  await Notification.create([
    {
      userId: student._id,
      type: "booking_accepted",
      message: `Your request for "${bright.title}" was accepted. Pay the NPR 7,500 deposit to confirm it.`,
      link: "/bookings",
    },
    {
      userId: landlord._id,
      type: "booking_requested",
      message: `${others[0].name} requested "${bright.title}".`,
      link: "/requests",
    },
    {
      userId: landlord._id,
      type: "booking_requested",
      message: `Student requested "${shared.title}".`,
      link: "/requests",
    },
  ]);
  const someListing = await Listing.findOne({ landlordId: l2._id });
  await Report.create({
    listingId: someListing._id,
    reporterId: others[1]._id,
    reason: "Photos do not match the actual room.",
  });

  console.log(
    `Seeded demo data. Accounts (password ${PASSWORD}): student@roomnest.test, landlord@roomnest.test, admin@roomnest.test`,
  );
}

module.exports = { seed, PASSWORD };

if (require.main === module) {
  const db = require("./db");
  (async () => {
    await db.connect();
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.deleteMany({})),
    );
    await seed();
    await db.disconnect();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
