const Order = require("../../models/Farm/order.model.js");

const getOrders = async (_req, res) => {
  try {
    const orders = await Order.find();
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error("Error fetching orders:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const createOrder = async (req, res) => {
  const order = req.body || {};

  if (!order.name || !order.weight || !order.price || !order.pickup || !order.delivery || !order.time) {
    return res.status(400).json({ success: false, message: "Please provide all fields" });
  }

  const normalized = { ...order };
  function toNum(n) {
    const v = Number(n);
    return Number.isFinite(v) ? v : undefined;
  }
  if (order.pickupLat !== undefined) normalized.pickupLat = toNum(order.pickupLat);
  if (order.pickupLng !== undefined) normalized.pickupLng = toNum(order.pickupLng);
  if (order.deliveryLat !== undefined) normalized.deliveryLat = toNum(order.deliveryLat);
  if (order.deliveryLng !== undefined) normalized.deliveryLng = toNum(order.deliveryLng);
  if (typeof order.pickupPlaceId === "string") normalized.pickupPlaceId = order.pickupPlaceId || null;
  if (typeof order.deliveryPlaceId === "string") normalized.deliveryPlaceId = order.deliveryPlaceId || null;

  const newOrder = new Order(normalized);

  try {
    await newOrder.save();
    res.status(201).json({ success: true, data: newOrder });
  } catch (error) {
    console.error("Error in create order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const updatedOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    const lockedStatuses = ["ACCEPTED", "PICKUP_EN_ROUTE", "PICKED_UP", "DELIVERY_EN_ROUTE", "DELIVERED", "COMPLETED"];
    if (lockedStatuses.includes(order.status)) {
      return res.status(400).json({ success: false, message: "Cannot edit order after driver acceptance/in progress" });
    }

    const wantsLocationChange = [
      "pickup", "pickupLat", "pickupLng", "pickupPlaceId",
      "delivery", "deliveryLat", "deliveryLng", "deliveryPlaceId"
    ].some((k) => Object.prototype.hasOwnProperty.call(updates, k));
    if (order.status === "ASSIGNED" && wantsLocationChange) {
      const assignedAt = order.assignmentAt ? new Date(order.assignmentAt).getTime() : 0;
      const tenMin = 10 * 60 * 1000;
      if (!assignedAt || (Date.now() - assignedAt) > tenMin) {
        return res.status(400).json({ success: false, message: "Pickup/Delivery can only be edited within 10 minutes after assignment" });
      }
    }
    function toNum(n) {
      const v = Number(n);
      return Number.isFinite(v) ? v : undefined;
    }
    if (updates.pickupLat !== undefined) updates.pickupLat = toNum(updates.pickupLat);
    if (updates.pickupLng !== undefined) updates.pickupLng = toNum(updates.pickupLng);
    if (updates.deliveryLat !== undefined) updates.deliveryLat = toNum(updates.deliveryLat);
    if (updates.deliveryLng !== undefined) updates.deliveryLng = toNum(updates.deliveryLng);
    if (typeof updates.pickupPlaceId === "string") updates.pickupPlaceId = updates.pickupPlaceId || null;
    if (typeof updates.deliveryPlaceId === "string") updates.deliveryPlaceId = updates.deliveryPlaceId || null;

    const updatedOrder = await Order.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updatedOrder) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    res.json({ success: true, data: updatedOrder });
  } catch (error) {
    console.error("Error updating order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const deleteOrder = async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    res.json({ success: true, message: "Order deleted successfully" });
  } catch (error) {
    console.error("Error deleting order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const assignOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { driverCode } = req.body;

    if (!driverCode) {
      return res.status(400).json({ success: false, message: "driverCode is required" });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const notAssignable = ["ACCEPTED", "PICKUP_EN_ROUTE", "PICKED_UP", "DELIVERY_EN_ROUTE", "DELIVERED", "COMPLETED"];
    if (notAssignable.includes(order.status)) {
      return res.status(400).json({ success: false, message: "Cannot reassign: order already accepted/in progress or completed" });
    }

    const Driver = require("../../models/Farm/driver.model.js");
    const driver = await Driver.findOne({ driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver with this code not found" });
    }
    if (driver.status === "INACTIVE") {
      return res.status(409).json({ success: false, message: "Cannot assign: driver is inactive" });
    }

    order.assignedDriverId = driver._id.toString();
    order.assignedDriverName = `${driver.driverCode} - ${driver.name}`;
    order.status = "ASSIGNED";
    order.assignmentAt = new Date();
    order.driverResponseAt = null;
    order.rejectionReason = null;

    await order.save();
    return res.json({ success: true, data: order });
  } catch (error) {
    console.error("Error assigning order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const unassignOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    order.assignedDriverId = null;
    order.assignedDriverName = null;
    order.status = "NEW";
    order.assignmentAt = null;
    order.driverResponseAt = null;
    order.rejectionReason = null;

    await order.save();
    res.json({ success: true, data: order });
  } catch (error) {
    console.error("Error unassigning order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const acceptOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // Get the authenticated driver's MongoDB ObjectId from unified auth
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

    // Check if order is assigned to this driver
    if (order.assignedDriverId && order.assignedDriverId !== actualDriverId) {
      return res.status(403).json({ success: false, message: "Order is assigned to another driver" });
    }

    order.status = "ACCEPTED";
    order.assignedDriverId = actualDriverId;
    order.driverResponseAt = new Date();
    await order.save();
    res.json({ success: true, data: order });
  } catch (error) {
    console.error("Error accepting order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const rejectOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // Get the authenticated driver's MongoDB ObjectId from unified auth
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

    // Check if order is assigned to this driver
    if (order.assignedDriverId && order.assignedDriverId !== actualDriverId) {
      return res.status(403).json({ success: false, message: "Order is assigned to another driver" });
    }

    order.status = "REJECTED";
    order.driverResponseAt = new Date();
    order.rejectionReason = reason || null;
    await order.save();
    res.json({ success: true, data: order });
  } catch (error) {
    console.error("Error rejecting order:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, driverId } = req.body || {};
    if (!status) {
      return res.status(400).json({ success: false, message: "status is required" });
    }
    const validStatuses = [
      "ACCEPTED",
      "PICKUP_EN_ROUTE",
      "PICKED_UP",
      "DELIVERY_EN_ROUTE",
      "DELIVERED",
      "COMPLETED",
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }
    if (order.assignedDriverId && driverId && order.assignedDriverId !== driverId) {
      return res.status(403).json({ success: false, message: "Order is assigned to another driver" });
    }

    order.status = status;
    if (status === "DELIVERED" || status === "COMPLETED") {
      order.deliveredAt = new Date();
    }
    await order.save();
    res.json({ success: true, data: order });
  } catch (error) {
    console.error("Error updating status:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

module.exports = {
  getOrders,
  createOrder,
  updatedOrder,
  deleteOrder,
  assignOrder,
  unassignOrder,
  acceptOrder,
  rejectOrder,
  updateOrderStatus,
};
