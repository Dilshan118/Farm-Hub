const express = require("express");
const {
  getDrivers,
  createDriver,
  updateDriver,
  deleteDriver,
  getDriverByCode,
  loginDriver,
  getMe,
  addMyVehicle,
  makeMyVehiclePrimary,
  removeMyVehicle,
  updateMyStatus,
  updateMyProfile,
} = require("../../controllers/Farm/driver.controller.js");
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

router.get("/", getDrivers);
router.post("/", createDriver);
router.get("/code/:driverCode", getDriverByCode);
router.post("/login", loginDriver);

// Driver-specific routes (more specific routes first)
router.get("/me", userAuth, requireDriverRole, getMe);
router.patch("/me", userAuth, requireDriverRole, updateMyProfile);
router.post("/me/status", userAuth, requireDriverRole, updateMyStatus);
router.post("/me/vehicles", userAuth, requireDriverRole, addMyVehicle);
router.post("/me/vehicles/:vehicleId/primary", userAuth, requireDriverRole, makeMyVehiclePrimary);
router.delete("/me/vehicles/:vehicleId", userAuth, requireDriverRole, removeMyVehicle);

// Generic routes (less specific routes last)
router.put("/:id", updateDriver);
router.delete("/:id", deleteDriver);

module.exports = router;
