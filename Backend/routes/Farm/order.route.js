const express = require("express");
const {
  createOrder,
  deleteOrder,
  getOrders,
  updatedOrder,
  assignOrder,
  unassignOrder,
  acceptOrder,
  rejectOrder,
  updateOrderStatus,
} = require("../../controllers/Farm/order.controller.js");
const { userAuth } = require("../../middleware/Farm/userAuth.js");

// Middleware to check if user is a driver
const requireDriverRole = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  if (req.user.role !== 'driver') {
    return res.status(403).json({ success: false, message: "Driver access required" });
  }

  next();
};

const router = express.Router();

router.post("/", createOrder);
router.get("/", getOrders);
router.put("/:id", updatedOrder);
router.delete("/:id", deleteOrder);
router.post("/:id/assign", assignOrder);
router.post("/:id/unassign", unassignOrder);
router.post(
  "/:id/accept",
  userAuth,
  requireDriverRole,
  acceptOrder,
);
router.post(
  "/:id/reject",
  userAuth,
  requireDriverRole,
  rejectOrder,
);
router.post(
  "/:id/status",
  userAuth,
  requireDriverRole,
  updateOrderStatus,
);

router.get("/driver/:driverCode/assigned", userAuth, requireDriverRole, async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const Driver = require("../../models/Farm/driver.model.js");
    const Student = require("../../models/Farm/Student/Users.js");

    // Get driver info from the authenticated user
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const actualDriverId = driver._id.toString();

    const orders = await Order.find({ assignedDriverId: actualDriverId, status: "ASSIGNED" }).sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error("Error fetching assigned orders:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

router.get("/driver/:driverCode/active", userAuth, requireDriverRole, async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const Driver = require("../../models/Farm/driver.model.js");
    const Student = require("../../models/Farm/Student/Users.js");

    // Get driver info from the authenticated user
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const actualDriverId = driver._id.toString();

    const activeStatuses = ["ACCEPTED", "PICKUP_EN_ROUTE", "PICKED_UP", "DELIVERY_EN_ROUTE"];
    const orders = await Order.find({ assignedDriverId: actualDriverId, status: { $in: activeStatuses } }).sort({ updatedAt: -1 });
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error("Error fetching active orders:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

router.get("/driver/:driverCode/delivered", userAuth, requireDriverRole, async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const Driver = require("../../models/Farm/driver.model.js");
    const Student = require("../../models/Farm/Student/Users.js");

    // Get driver info from the authenticated user
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const actualDriverId = driver._id.toString();

    const { from, to } = req.query || {};
    const q = { assignedDriverId: actualDriverId, status: "DELIVERED" };
    if (from || to) {
      const range = {};
      if (from) range.$gte = new Date(from);
      if (to) range.$lte = new Date(to);
      q.deliveredAt = range;
    }
    const orders = await Order.find(q).sort({ deliveredAt: -1, updatedAt: -1 });
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error("Error fetching delivered orders:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

const earningsStatuses = ["DELIVERED", "COMPLETED"];

router.get("/driver/:driverCode/earnings/monthly", userAuth, requireDriverRole, async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const Driver = require("../../models/Farm/driver.model.js");
    const Student = require("../../models/Farm/Student/Users.js");

    // Get driver info from the authenticated user
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const actualDriverId = driver._id.toString();

    const year = Number(req.query?.year) || new Date().getFullYear();
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year + 1, 0, 1));

    const pipeline = [
      {
        $match: {
          assignedDriverId: actualDriverId,
          status: { $in: earningsStatuses },
          deliveredAt: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: { month: { $month: "$deliveredAt" } },
          totalAmount: { $sum: { $toDouble: "$price" } },
          orderCount: { $sum: 1 },
          totalWeightKg: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$weight", null] }, { $ne: ["$weight", ""] }] },
                { $toDouble: "$weight" },
                0,
              ],
            },
          },
          firstDelivery: { $min: "$deliveredAt" },
          lastDelivery: { $max: "$deliveredAt" },
        },
      },
      {
        $project: {
          _id: 0,
          month: "$_id.month",
          totalAmount: 1,
          orderCount: 1,
          totalWeightKg: 1,
          firstDelivery: 1,
          lastDelivery: 1,
          avgOrderAmount: {
            $cond: [
              { $gt: ["$orderCount", 0] },
              { $divide: ["$totalAmount", "$orderCount"] },
              0,
            ],
          },
        },
      },
      { $sort: { month: 1 } },
    ];

    const rows = await Order.aggregate(pipeline);
    const monthMap = new Map(rows.map((row) => [row.month, row]));

    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const baseDate = new Date(Date.UTC(year, index, 1));
      const label = baseDate.toLocaleString("en-US", { month: "short" });
      const entry = monthMap.get(month);

      if (!entry) {
        return {
          month,
          monthName: label,
          totalAmount: 0,
          orderCount: 0,
          avgOrderAmount: 0,
          totalWeightKg: 0,
          firstDelivery: null,
          lastDelivery: null,
        };
      }

      return {
        month,
        monthName: label,
        totalAmount: entry.totalAmount,
        orderCount: entry.orderCount,
        avgOrderAmount: entry.avgOrderAmount,
        totalWeightKg: entry.totalWeightKg,
        firstDelivery: entry.firstDelivery,
        lastDelivery: entry.lastDelivery,
      };
    });

    const totals = months.reduce(
      (acc, month) => {
        acc.totalAmount += month.totalAmount;
        acc.totalOrders += month.orderCount;
        acc.totalWeightKg += month.totalWeightKg;
        if (month.orderCount > 0) acc.activeMonths += 1;
        return acc;
      },
      { totalAmount: 0, totalOrders: 0, totalWeightKg: 0, activeMonths: 0 },
    );

    const bestMonth = months.reduce((best, current) => {
      if (!best || current.totalAmount > best.totalAmount) return current.orderCount ? current : best;
      return best;
    }, null);

    res.json({
      success: true,
      data: {
        months,
        totals: {
          totalAmount: totals.totalAmount,
          totalOrders: totals.totalOrders,
          totalWeightKg: totals.totalWeightKg,
          activeMonths: totals.activeMonths,
          averagePerOrder: totals.totalOrders ? totals.totalAmount / totals.totalOrders : 0,
        },
        bestMonth,
      },
    });
  } catch (error) {
    console.error("Error getting earnings summary:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Admin earnings endpoints (for driver admin dashboard)
router.get("/earnings/monthly", async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const year = Number(req.query?.year) || new Date().getFullYear();
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year + 1, 0, 1));

    const pipeline = [
      {
        $match: {
          status: { $in: earningsStatuses },
          deliveredAt: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: { month: { $month: "$deliveredAt" } },
          totalAmount: { $sum: { $toDouble: "$price" } },
          orderCount: { $sum: 1 },
          totalWeightKg: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ["$weight", null] }, { $ne: ["$weight", ""] }] },
                { $toDouble: "$weight" },
                0,
              ],
            },
          },
          firstDelivery: { $min: "$deliveredAt" },
          lastDelivery: { $max: "$deliveredAt" },
        },
      },
      {
        $project: {
          _id: 0,
          month: "$_id.month",
          totalAmount: 1,
          orderCount: 1,
          totalWeightKg: 1,
          firstDelivery: 1,
          lastDelivery: 1,
          avgOrderAmount: {
            $cond: [
              { $gt: ["$orderCount", 0] },
              { $divide: ["$totalAmount", "$orderCount"] },
              0,
            ],
          },
        },
      },
      { $sort: { month: 1 } },
    ];

    const rows = await Order.aggregate(pipeline);
    const monthMap = new Map(rows.map((row) => [row.month, row]));

    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const baseDate = new Date(Date.UTC(year, index, 1));
      const label = baseDate.toLocaleString("en-US", { month: "short" });
      const entry = monthMap.get(month);

      if (!entry) {
        return {
          month,
          monthName: label,
          totalAmount: 0,
          orderCount: 0,
          avgOrderAmount: 0,
          totalWeightKg: 0,
          firstDelivery: null,
          lastDelivery: null,
        };
      }

      return {
        month,
        monthName: label,
        totalAmount: entry.totalAmount,
        orderCount: entry.orderCount,
        avgOrderAmount: entry.avgOrderAmount,
        totalWeightKg: entry.totalWeightKg,
        firstDelivery: entry.firstDelivery,
        lastDelivery: entry.lastDelivery,
      };
    });

    const totals = months.reduce(
      (acc, month) => {
        acc.totalAmount += month.totalAmount;
        acc.totalOrders += month.orderCount;
        acc.totalWeightKg += month.totalWeightKg;
        if (month.orderCount > 0) acc.activeMonths += 1;
        return acc;
      },
      { totalAmount: 0, totalOrders: 0, totalWeightKg: 0, activeMonths: 0 },
    );

    const bestMonth = months.reduce((best, current) => {
      if (!best || current.totalAmount > best.totalAmount) return current.orderCount ? current : best;
      return best;
    }, null);

    res.json({
      success: true,
      data: {
        months,
        totals: {
          totalAmount: totals.totalAmount,
          totalOrders: totals.totalOrders,
          totalWeightKg: totals.totalWeightKg,
          activeMonths: totals.activeMonths,
          averagePerOrder: totals.totalOrders ? totals.totalAmount / totals.totalOrders : 0,
        },
        bestMonth,
      },
    });
  } catch (error) {
    console.error("Error getting admin earnings summary:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Admin summary endpoint
router.get("/summary", async (req, res) => {
  try {
    const Order = require("../../models/Farm/order.model.js");
    const Driver = require("../../models/Farm/driver.model.js");

    const { from, to } = req.query || {};
    const dateFilter = {};

    if (from || to) {
      const range = {};
      if (from) range.$gte = new Date(from);
      if (to) range.$lte = new Date(to);
      dateFilter.createdAt = range;
    }

    // Get order statistics
    const [
      totalOrders,
      newOrders,
      assignedOrders,
      activeOrders,
      completedOrders,
      totalDrivers,
      activeDrivers,
      totalRevenue
    ] = await Promise.all([
      Order.countDocuments(dateFilter),
      Order.countDocuments({ ...dateFilter, status: "NEW" }),
      Order.countDocuments({ ...dateFilter, status: "ASSIGNED" }),
      Order.countDocuments({
        ...dateFilter,
        status: { $in: ["ACCEPTED", "PICKUP_EN_ROUTE", "PICKED_UP", "DELIVERY_EN_ROUTE"] }
      }),
      Order.countDocuments({
        ...dateFilter,
        status: { $in: ["DELIVERED", "COMPLETED"] }
      }),
      Driver.countDocuments(),
      Driver.countDocuments({ status: "ACTIVE" }),
      Order.aggregate([
        { $match: { ...dateFilter, status: { $in: earningsStatuses } } },
        { $group: { _id: null, total: { $sum: { $toDouble: "$price" } } } }
      ])
    ]);

    const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

    res.json({
      success: true,
      data: {
        orders: {
          total: totalOrders,
          new: newOrders,
          assigned: assignedOrders,
          active: activeOrders,
          completed: completedOrders,
        },
        drivers: {
          total: totalDrivers,
          active: activeDrivers,
          inactive: totalDrivers - activeDrivers,
        },
        revenue: {
          total: revenue,
          average: completedOrders > 0 ? revenue / completedOrders : 0,
        }
      }
    });
  } catch (error) {
    console.error("Error getting admin summary:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;
