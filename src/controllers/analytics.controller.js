import { getCollections } from "../config/db.js";
import { parseDateOnly, todayInDhaka } from "../utils/pricing.js";
import { fillMonths, lastMonths, monthStart } from "../utils/analytics.js";

const MONTHS = 6;
const STATUSES = ["pending", "approved", "rejected"];

// "YYYY-MM" (বাংলাদেশের সময়) অনুযায়ী ভাগ করার expression
const byMonth = (field) => ({
  $dateToString: { format: "%Y-%m", date: `$${field}`, timezone: "Asia/Dhaka" },
});

// সম্পন্ন rental: completed, অথবা confirmed যার শেষ তারিখ পার হয়েছে
const completedFilter = (today) => ({
  $or: [
    { bookingStatus: "completed" },
    { bookingStatus: "confirmed", endDate: { $lt: today } },
  ],
});

// পেমেন্ট না করে মেয়াদ ফুরানো (পরিত্যক্ত) booking গোনা হবে না
const meaningfulFilter = (now) => ({
  $nor: [{ bookingStatus: "pending", holdExpiresAt: { $lte: now } }],
});

const statusBreakdown = (rows) =>
  STATUSES.map((status) => ({
    status,
    count: rows.find((row) => row._id === status)?.count ?? 0,
  }));

// GET /api/analytics/admin
export const getAdminAnalytics = async (req, res, next) => {
  try {
    const { users, equipment, bookings, payments } = await getCollections();

    const now = new Date();
    const today = parseDateOnly(todayInDhaka());
    const months = lastMonths(MONTHS);
    const rangeStart = monthStart(months[0].key);

    const [
      totalUsers,
      totalEquipment,
      pendingApprovals,
      totalBookings,
      completedRentals,
      revenueRows,
      bookingRows,
      revenueByMonthRows,
      statusRows,
    ] = await Promise.all([
      users.countDocuments(),
      equipment.countDocuments(),
      equipment.countDocuments({ status: "pending" }),
      bookings.countDocuments(meaningfulFilter(now)),
      bookings.countDocuments(completedFilter(today)),
      payments
        .aggregate([
          { $match: { status: "succeeded" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
        .toArray(),
      bookings
        .aggregate([
          { $match: { createdAt: { $gte: rangeStart }, ...meaningfulFilter(now) } },
          { $group: { _id: byMonth("createdAt"), bookings: { $sum: 1 } } },
        ])
        .toArray(),
      payments
        .aggregate([
          { $match: { status: "succeeded", paidAt: { $gte: rangeStart } } },
          { $group: { _id: byMonth("paidAt"), revenue: { $sum: "$amount" } } },
        ])
        .toArray(),
      equipment
        .aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        .toArray(),
    ]);

    const bookingSeries = fillMonths(months, bookingRows, ["bookings"]);
    const revenueSeries = fillMonths(months, revenueByMonthRows, ["revenue"]);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalEquipment,
          totalBookings,
          pendingApprovals,
          completedRentals,
          totalRevenue: revenueRows[0]?.total ?? 0,
        },
        monthly: bookingSeries.map((row, i) => ({
          ...row,
          revenue: revenueSeries[i].revenue,
        })),
        equipmentByStatus: statusBreakdown(statusRows),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/analytics/owner
export const getOwnerAnalytics = async (req, res, next) => {
  try {
    const { equipment, bookings, payments } = await getCollections();

    const email = req.user.email;
    const today = parseDateOnly(todayInDhaka());
    const months = lastMonths(MONTHS);
    const rangeStart = monthStart(months[0].key);

    const [totalEquipment, completedRentals, earningsRows, monthlyRows, statusRows] =
      await Promise.all([
        equipment.countDocuments({ "owner.email": email }),
        bookings.countDocuments({ ownerEmail: email, ...completedFilter(today) }),
        payments
          .aggregate([
            { $match: { ownerEmail: email, status: "succeeded" } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ])
          .toArray(),
        payments
          .aggregate([
            {
              $match: {
                ownerEmail: email,
                status: "succeeded",
                paidAt: { $gte: rangeStart },
              },
            },
            { $group: { _id: byMonth("paidAt"), earnings: { $sum: "$amount" } } },
          ])
          .toArray(),
        equipment
          .aggregate([
            { $match: { "owner.email": email } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ])
          .toArray(),
      ]);

    const monthly = fillMonths(months, monthlyRows, ["earnings"]);

    res.json({
      success: true,
      data: {
        stats: {
          totalEquipment,
          completedRentals,
          totalEarnings: earningsRows[0]?.total ?? 0,
          thisMonthEarnings: monthly[monthly.length - 1]?.earnings ?? 0,
        },
        monthly,
        equipmentByStatus: statusBreakdown(statusRows),
      },
    });
  } catch (error) {
    next(error);
  }
};