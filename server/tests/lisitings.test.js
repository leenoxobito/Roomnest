const { api, setupDb, makeUser, makeListing } = require("./helpers");
const Listing = require("../src/models/Listing").default;

setupDb();

const body = {
  title: "Sunny single room",
  rent: 9000,
  deposit: 9000,
  area: "Kirtipur",
  roomType: "single",
  amenities: ["Wi-Fi"],
  status: "published",
};

test("unapproved landlord can save a draft but not publish", async () => {
  const { auth } = await makeUser("landlord", { landlordApproved: false });

  await api().post("/api/listings").set(auth).send(body).expect(403);

  await api()
    .post("/api/listings")
    .set(auth)
    .send({ ...body, status: "draft" })
    .expect(201);
});

test("approved landlord creates a listing; students cannot", async () => {
  const landlord = await makeUser("landlord");
  const student = await makeUser("student");

  const res = await api()
    .post("/api/listings")
    .set(landlord.auth)
    .send(body)
    .expect(201);

  expect(res.body.listing.landlordId).toBe(landlord.user.id);

  await api().post("/api/listings").set(student.auth).send(body).expect(403);
});

test("listing validation rejects bad input", async () => {
  const { auth } = await makeUser("landlord");

  const res = await api()
    .post("/api/listings")
    .set(auth)
    .send({ ...body, rent: -5, roomType: "castle" });

  expect(res.status).toBe(400);
  expect(Array.isArray(res.body.errors)).toBe(true);

  expect(res.body.errors.map((e) => e.field)).toEqual(
    expect.arrayContaining(["rent", "roomType"]),
  );
});

test("search filters, sorts and paginates published listings", async () => {
  const { user } = await makeUser("landlord");

  await Promise.all([
    makeListing(user._id, {
      title: "Cheap shared",
      roomType: "shared",
      rent: 4000,
    }),
    makeListing(user._id, {
      title: "Mid single",
      roomType: "single",
      rent: 8000,
    }),
    makeListing(user._id, {
      title: "Pricey single",
      roomType: "single",
      rent: 15000,
    }),
    makeListing(user._id, {
      title: "Draft single",
      roomType: "single",
      rent: 7000,
      status: "draft",
    }),
  ]);

  const res = await api()
    .get("/api/listings?roomType=single&maxRent=10000")
    .expect(200);

  expect(res.body.items.map((l) => l.title)).toEqual(["Mid single"]);

  const sorted = await api()
    .get("/api/listings?sort=rent_asc&limit=2&page=2")
    .expect(200);

  expect(sorted.body.items.map((l) => l.rent)).toEqual([15000]);
  expect(sorted.body).toMatchObject({ total: 3, pages: 2, page: 2 });
});

test("keyword search matches title and area, regex characters are escaped", async () => {
  const { user } = await makeUser("landlord");

  await makeListing(user._id, {
    title: "Room near campus",
    area: "Kirtipur",
  });

  await makeListing(user._id, {
    title: "Flat room",
    area: "Thamel",
  });

  expect((await api().get("/api/listings?q=kirti")).body.total).toBe(1);
  expect((await api().get("/api/listings?q=.*")).body.total).toBe(0);
});

test("drafts are hidden from the public but visible to the owner", async () => {
  const owner = await makeUser("landlord");
  const listing = await makeListing(owner.user._id, { status: "draft" });

  await api().get(`/api/listings/${listing.id}`).expect(404);
  await api().get(`/api/listings/${listing.id}`).set(owner.auth).expect(200);
});

test("landlords cannot edit or delete someone else's listing", async () => {
  const owner = await makeUser("landlord");
  const other = await makeUser("landlord");
  const listing = await makeListing(owner.user._id);

  await api()
    .patch(`/api/listings/${listing.id}`)
    .set(other.auth)
    .send({ rent: 1 })
    .expect(404);

  await api().delete(`/api/listings/${listing.id}`).set(other.auth).expect(404);

  const res = await api()
    .patch(`/api/listings/${listing.id}`)
    .set(owner.auth)
    .send({ rent: 9500 })
    .expect(200);

  expect(res.body.listing).toMatchObject({
    rent: 9500,
    title: listing.title,
    status: "published",
  });
});

test("photo upload accepts images and rejects other files", async () => {
  const { auth, user } = await makeUser("landlord");
  const listing = await makeListing(user._id);
  const png = Buffer.from("89504e470d0a1a0a", "hex");

  const uploadResponse = await api()
    .post(`/api/listings/${listing.id}/photos`)
    .set(auth)
    .attach("photos", png, {
      filename: "room.png",
      contentType: "image/png",
    });

  expect(uploadResponse.status).toBe(200);

  expect(uploadResponse.body.listing.photos[0]).toBe(
    "https://res.cloudinary.com/test/image/upload/room.png",
  );

  await api()
    .post(`/api/listings/${listing.id}/photos`)
    .set(auth)
    .attach("photos", Buffer.from("hi"), {
      filename: "x.txt",
      contentType: "text/plain",
    })
    .expect(400);

  await api()
    .delete(`/api/listings/${listing.id}/photos`)
    .set(auth)
    .send({ url: uploadResponse.body.listing.photos[0] })
    .expect(200);
});

test("admin can hide an unsafe listing; landlord cannot republish it", async () => {
  const admin = await makeUser("admin");
  const owner = await makeUser("landlord");
  const listing = await makeListing(owner.user._id);

  await api()
    .patch(`/api/admin/listings/${listing.id}`)
    .set(admin.auth)
    .send({ status: "hidden", hiddenReason: "Fake photos" })
    .expect(200);

  expect((await api().get("/api/listings")).body.total).toBe(0);

  await api()
    .patch(`/api/listings/${listing.id}`)
    .set(owner.auth)
    .send({ status: "published" })
    .expect(403);
});

test("students report listings and admins review reports", async () => {
  const admin = await makeUser("admin");
  const student = await makeUser("student");
  const owner = await makeUser("landlord");
  const listing = await makeListing(owner.user._id);

  await api()
    .post(`/api/listings/${listing.id}/report`)
    .set(student.auth)
    .send({ reason: "Looks like a scam" })
    .expect(201);

  const reports = await api()
    .get("/api/admin/reports")
    .set(admin.auth)
    .expect(200);

  expect(reports.body.items).toHaveLength(1);

  await api()
    .patch(`/api/admin/reports/${reports.body.items[0]._id}`)
    .set(admin.auth)
    .send({ status: "resolved" })
    .expect(200);

  await api().get("/api/admin/reports").set(student.auth).expect(403);
});

test("admin approves landlords and sees platform statistics", async () => {
  const admin = await makeUser("admin");
  const pending = await makeUser("landlord", { landlordApproved: false });

  const list = await api()
    .get("/api/admin/users?pending=true")
    .set(admin.auth)
    .expect(200);

  expect(list.body.items.map((u) => u._id)).toContain(pending.user.id);

  await api()
    .patch(`/api/admin/users/${pending.user.id}`)
    .set(admin.auth)
    .send({ landlordApproved: true })
    .expect(200);

  await api().post("/api/listings").set(pending.auth).send(body).expect(201);

  const stats = await api().get("/api/admin/stats").set(admin.auth).expect(200);

  expect(stats.body).toMatchObject({
    pendingLandlords: 0,
    listings: { published: 1 },
  });

  expect(await Listing.countDocuments()).toBe(1);
});
