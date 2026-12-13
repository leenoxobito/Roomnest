import catchAsync from "../utils/catchAsync";
import Listing from "../models/Listing";
import Booking from "../models/Booking";
import Payment from "../models/Payment";

export const getLandlordStats = catchAsync(async (req, res) => {
  const landlordId = req.user!._id;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const startOfSixMonthsAgo = new Date(
    now.getFullYear(),
    now.getMonth() - 5,
    1,
  );

  const [
    activeListings,
    newListingsThisMonth,
    pendingRequests,
    revenueThisMonthResult,
    revenueLastMonthResult,
    publishedListings,
    occupiedBookings,
    monthlyPayments,
    monthlyBookings,
  ] = await Promise.all([
    Listing.countDocuments({
      landlordId,
      status: "published",
    }),

    Listing.countDocuments({
      landlordId,
      createdAt: { $gte: startOfMonth },
    }),

    Booking.countDocuments({
      landlordId,
      status: "requested",
    }),

    Payment.aggregate([
      {
        $match: {
          landlordId,
          status: "completed",
          paidAt: { $gte: startOfMonth, $lte: now },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
        },
      },
    ]),

    Payment.aggregate([
      {
        $match: {
          landlordId,
          status: "completed",
          paidAt: {
            $gte: startOfLastMonth,
            $lt: startOfMonth,
          },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
        },
      },
    ]),

    Listing.find({
      landlordId,
      status: "published",
    }).select("_id beds"),

    Booking.find({
      landlordId,
      status: { $in: ["confirmed", "completed"] },
      moveIn: { $lte: now },
      endDate: { $gt: now },
    }).select("listingId"),

    Payment.aggregate([
      {
        $match: {
          landlordId,
          status: "completed",
          paidAt: { $gte: startOfSixMonthsAgo, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$paidAt" },
            month: { $month: "$paidAt" },
          },
          revenue: { $sum: "$amount" },
        },
      },
    ]),

    Booking.aggregate([
      {
        $match: {
          landlordId,
          createdAt: { $gte: startOfSixMonthsAgo, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          bookings: { $sum: 1 },
        },
      },
    ]),
  ]);

  const revenueThisMonth = revenueThisMonthResult[0]?.total ?? 0;
  const revenueLastMonth = revenueLastMonthResult[0]?.total ?? 0;

  const revenueChangePct =
    revenueLastMonth > 0
      ? Math.round(
          ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100,
        )
      : null;

  const totalBeds = publishedListings.reduce(
    (total, listing) => total + listing.beds,
    0,
  );

  const occupiedListingIds = new Set(
    occupiedBookings.map((booking) => String(booking.listingId)),
  );

  const occupiedBeds = publishedListings.reduce(
    (total, listing) =>
      total + (occupiedListingIds.has(String(listing._id)) ? listing.beds : 0),
    0,
  );

  const occupancyPct =
    totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const series = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);

    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    const revenue =
      monthlyPayments.find(
        (item) => item._id.year === year && item._id.month === month,
      )?.revenue ?? 0;

    const bookings =
      monthlyBookings.find(
        (item) => item._id.year === year && item._id.month === month,
      )?.bookings ?? 0;

    return {
      month: date.toLocaleString("en", { month: "short" }),
      revenue,
      bookings,
    };
  });

  res.json({
    activeListings,
    newListingsThisMonth,
    pendingRequests,
    revenueThisMonth,
    revenueChangePct,
    occupancyPct,
    series,
  });
});
