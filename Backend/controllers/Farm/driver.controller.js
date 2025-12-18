const Driver = require("../../models/Farm/driver.model.js");
const Student = require("../../models/Farm/Student/Users.js");
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { syncDriverToStudent, ensureDriverStudentSync } = require('../../utils/Farm/driverSync.js');

// Inline auth utilities (replacing deleted auth.js)
const hashPassword = (password) => bcrypt.hashSync(password, 10);
const verifyPassword = (password, hash) => bcrypt.compareSync(password, hash);
const signToken = (payload) => jwt.sign(payload, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });

// Helper function to find driver by either MongoDB ID or driverCode
async function findDriverByAuth(auth) {
  const id = auth?.driverId;
  const driverCode = auth?.driverCode;

  if (!id && !driverCode) {
    return null;
  }

  // Try to find by MongoDB ID first (old system)
  if (id && id.match(/^[0-9a-fA-F]{24}$/)) {
    const driver = await Driver.findById(id);
    if (driver) return driver;
  }

  // If not found or ID is not MongoDB format, try by driverCode (new system)
  if (driverCode) {
    return await Driver.findOne({ driverCode });
  }

  return null;
}

function normalizePhone(phone) {
  if (phone === undefined) return undefined;
  if (typeof phone !== "string") {
    throw new Error("Phone must be a string");
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length !== 10) {
    throw new Error("Phone number must be exactly 10 digits");
  }
  return digits;
}

const getDrivers = async (_req, res) => {
  try {
    const drivers = await Driver.find().sort({ createdAt: -1 });
    res.json({ success: true, data: drivers });
  } catch (error) {
    console.error("Error fetching drivers:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const getDriverByCode = async (req, res) => {
  try {
    const { driverCode } = req.params;
    const driver = await Driver.findOne({ driverCode: driverCode.toUpperCase() });
    if (!driver) return res.status(404).json({ success: false, message: "Driver not found" });
    res.json({ success: true, data: driver });
  } catch (error) {
    console.error("Error fetching driver by code:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

async function generateDriverCode() {
  const last = await Driver.findOne().sort({ createdAt: -1 }).lean();
  const lastNum = last && last.driverCode ? parseInt(String(last.driverCode).replace(/\D/g, ""), 10) || 0 : 0;
  const nextNum = lastNum + 1;
  return `DR${nextNum.toString().padStart(3, '0')}`;
}

const createDriver = async (req, res) => {
  try {
    const { name, phone, licenseNumber, vehicleType, vehicleNumber, vehicleMaxCapacityKg, password, email } = req.body;
    if (!name || !phone || !licenseNumber || !password) {
      return res.status(400).json({ success: false, message: "name, phone, licenseNumber and password are required" });
    }

    let normalizedPhone;
    try {
      normalizedPhone = normalizePhone(String(phone));
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    // Check for existing driver by license number
    const existingDriver = await Driver.findOne({ licenseNumber: licenseNumber.trim() });
    if (existingDriver) {
      return res.status(409).json({ success: false, message: "Driver with this license already exists" });
    }

    // Check for existing user by email (if provided)
    if (email) {
      const existingUserByEmail = await Student.findOne({ email: email.trim() });
      if (existingUserByEmail) {
        return res.status(409).json({ success: false, message: "Email address is already registered" });
      }
    }

    const driverCode = await generateDriverCode();
    const passwordHash = hashPassword(password);
    const vehicles = [];
    if (vehicleNumber) {
      const cap = Number(vehicleMaxCapacityKg);
      if (!Number.isFinite(cap) || cap <= 0) {
        return res.status(400).json({ success: false, message: "vehicleMaxCapacityKg is required and must be > 0 when providing a vehicle" });
      }
      vehicles.push({ type: vehicleType || "", number: vehicleNumber, maxCapacityKg: cap, isPrimary: true });
    }

    // Create driver record
    const driver = new Driver({ driverCode, name, phone: normalizedPhone, licenseNumber, vehicleType, vehicleNumber, vehicles, passwordHash });
    await driver.save();

    // Also create a User record for authentication (if email provided or generate one)

    const driverEmail = email || `${driverCode.toLowerCase()}@driver.farmhub.local`;
    const hashedPassword = await bcrypt.hash(password, 10);

    // Check if user already exists with this email or driverCode
    const existingUserByEmail = await Student.findOne({ email: driverEmail });
    const existingUserByDriverCode = await Student.findOne({ driverCode: driverCode });

    if (existingUserByDriverCode) {
      // Update existing user record instead of creating new one
      await Student.updateOne(
        { driverCode: driverCode },
        {
          email: driverEmail,
          password: hashedPassword,
          contact: normalizedPhone,
          role: 'driver',
          course: 'Driver Operations',
          isAccountVerified: true,
        }
      );
    } else if (!existingUserByEmail) {
      // Create new user record
      const [firstName, ...lastNameParts] = name.split(' ');
      const lastName = lastNameParts.join(' ') || 'Driver';

      const userData = {
        first_name: firstName,
        last_name: lastName,
        email: driverEmail,
        password: hashedPassword,
        role: 'driver',
        contact: normalizedPhone,
        course: 'Driver Operations',
        isAccountVerified: true,
        driverCode: driverCode,
      };

      const user = new Student(userData);
      await user.save();
    } else {
      // Update existing user with driverCode
      await Student.updateOne(
        { email: driverEmail },
        {
          driverCode: driverCode,
          password: hashedPassword,
          contact: normalizedPhone,
          role: 'driver',
          course: 'Driver Operations',
          isAccountVerified: true,
        }
      );
    }

    const { passwordHash: _hidden, ...safe } = driver.toObject();
    res.status(201).json({ success: true, data: { ...safe, email: driverEmail } });
  } catch (error) {
    console.error("Error creating driver:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const loginDriver = async (req, res) => {
  try {
    const { driverCode, password } = req.body || {};
    if (!driverCode || !password) {
      return res.status(400).json({ success: false, message: "driverCode and password are required" });
    }
    let driver = await Driver.findOne({ driverCode: driverCode.toUpperCase() }).select("+passwordHash name phone driverCode status vehicleType vehicleNumber vehicles");

    let isAuthenticated = false;

    // 1. Try Driver auth
    if (driver && driver.passwordHash) {
      if (verifyPassword(password, driver.passwordHash)) {
        isAuthenticated = true;
      }
    }

    // 2. Fallback to Student auth (Self-healing)
    if (!isAuthenticated && driver) {
      const student = await Student.findOne({ driverCode: driverCode.toUpperCase() });
      if (student && await bcrypt.compare(password, student.password)) {
        // Auth success via Student record - Sync password to Driver
        driver.passwordHash = hashPassword(password);
        await driver.save();
        isAuthenticated = true;
      }
    }

    if (!driver || !isAuthenticated) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const token = signToken({ sub: driver._id.toString(), code: driver.driverCode });
    return res.json({
      success: true,
      token,
      driver: {
        driverCode: driver.driverCode,
        name: driver.name,
        phone: driver.phone,
        status: driver.status,
        vehicleType: driver.vehicleType,
        vehicleNumber: driver.vehicleNumber,
        vehicles: driver.vehicles,
      },
    });
  } catch (error) {
    console.error("Error during driver login:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const getMe = async (req, res) => {
  try {
    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Select only the fields we want to return
    const driverData = {
      _id: driver._id,
      name: driver.name,
      phone: driver.phone,
      licenseNumber: driver.licenseNumber,
      driverCode: driver.driverCode,
      status: driver.status,
      vehicleType: driver.vehicleType,
      vehicleNumber: driver.vehicleNumber,
      vehicles: driver.vehicles,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt
    };

    res.json({ success: true, data: driverData });
  } catch (error) {
    console.error("Error fetching me:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const addMyVehicle = async (req, res) => {
  try {
    const { type, number, isPrimary, maxCapacityKg } = req.body || {};
    if (!number || typeof number !== "string") {
      return res.status(400).json({ success: false, message: "Vehicle number is required" });
    }
    const cap = Number(maxCapacityKg);
    if (!Number.isFinite(cap) || cap <= 0) {
      return res.status(400).json({ success: false, message: "maxCapacityKg is required and must be > 0" });
    }

    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    let willBePrimary = Boolean(isPrimary);
    if (!driver.vehicles || driver.vehicles.length === 0) {
      willBePrimary = true;
    }
    if (willBePrimary) {
      driver.vehicles = (driver.vehicles || []).map((v) => ({ ...(v.toObject?.() ?? v), isPrimary: false }));
    }
    driver.vehicles.push({ type: type || "", number: String(number).trim(), maxCapacityKg: cap, isPrimary: willBePrimary });

    const primary = driver.vehicles.find((v) => v.isPrimary) || driver.vehicles[0];
    if (primary) {
      driver.vehicleType = primary.type || driver.vehicleType || "";
      driver.vehicleNumber = primary.number || driver.vehicleNumber || "";
    }

    await driver.save();

    // Sync vehicle data to Student record for consistency
    await syncDriverToStudent(user.driverCode, driver);

    res.status(201).json({ success: true, data: driver });
  } catch (error) {
    console.error("Error adding vehicle:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const makeMyVehiclePrimary = async (req, res) => {
  try {
    const { vehicleId } = req.params;
    if (!vehicleId) {
      return res.status(400).json({ success: false, message: "vehicleId is required" });
    }

    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }
    const vehicle = driver.vehicles.id(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    driver.vehicles = driver.vehicles.map((v) => ({ ...(v.toObject?.() ?? v), isPrimary: v.id === vehicleId }));
    driver.vehicleType = vehicle.type || driver.vehicleType || "";
    driver.vehicleNumber = vehicle.number || driver.vehicleNumber || "";

    await driver.save();

    // Sync vehicle data to Student record for consistency
    await syncDriverToStudent(user.driverCode, driver);

    res.json({ success: true, data: driver });
  } catch (error) {
    console.error("Error updating primary vehicle:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const removeMyVehicle = async (req, res) => {
  try {
    const { vehicleId } = req.params;

    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const vehicle = driver.vehicles.id(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const wasPrimary = vehicle.isPrimary;
    vehicle.deleteOne();

    if (wasPrimary && driver.vehicles.length > 0) {
      driver.vehicles[0].isPrimary = true;
      driver.vehicleType = driver.vehicles[0].type || driver.vehicleType || "";
      driver.vehicleNumber = driver.vehicles[0].number || driver.vehicleNumber || "";
    }

    if (driver.vehicles.length === 0) {
      driver.vehicleType = "";
      driver.vehicleNumber = "";
    }

    await driver.save();

    // Sync vehicle data to Student record for consistency
    await syncDriverToStudent(user.driverCode, driver);

    res.json({ success: true, data: driver });
  } catch (error) {
    console.error("Error removing vehicle:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateMyStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!status || !["ACTIVE", "INACTIVE"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const updatedDriver = await Driver.findByIdAndUpdate(driver._id, { status }, { new: true });
    if (!updatedDriver) return res.status(404).json({ success: false, message: "Driver not found" });

    // Sync status data to Student record for consistency
    await syncDriverToStudent(user.driverCode, updatedDriver);

    res.json({ success: true, data: updatedDriver });
  } catch (error) {
    console.error("Error updating status:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    // Get driver info from the authenticated user
    const Student = require("../../models/Farm/Student/Users.js");
    const user = await Student.findById(req.user.id);
    if (!user || !user.driverCode) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Find driver by driverCode to get MongoDB ObjectId
    const driver = await Driver.findOne({ driverCode: user.driverCode });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const updates = { ...req.body };
    if (updates.phone !== undefined) {
      try {
        updates.phone = normalizePhone(String(updates.phone));
      } catch (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
    }

    // Update driver record (single source of truth)
    const updatedDriver = await Driver.findByIdAndUpdate(driver._id, updates, { new: true, runValidators: true });
    if (!updatedDriver) return res.status(404).json({ success: false, message: "Driver not found" });

    // Sync critical data to Student record for authentication consistency
    await syncDriverToStudent(user.driverCode, updatedDriver);

    res.json({ success: true, data: updatedDriver });
  } catch (error) {
    console.error("Error updating profile:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

module.exports = {
  getDrivers,
  createDriver,
  getDriverByCode,
  deleteDriver: async (req, res) => {
    try {
      const driver = await Driver.findByIdAndDelete(req.params.id);
      if (!driver) {
        return res.status(404).json({ success: false, message: "Driver not found" });
      }
      res.json({ success: true, message: "Driver deleted successfully" });
    } catch (error) {
      console.error("Error deleting driver:", error.message);
      res.status(500).json({ success: false, message: "Server error" });
    }
  },
  updateDriver: async (req, res) => {
    try {
      const { id } = req.params;
      const updates = { ...req.body };
      if (updates.phone !== undefined) {
        try {
          updates.phone = normalizePhone(String(updates.phone));
        } catch (err) {
          return res.status(400).json({ success: false, message: err.message });
        }
      }
      const driver = await Driver.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
      if (!driver) {
        return res.status(404).json({ success: false, message: "Driver not found" });
      }
      res.json({ success: true, data: driver });
    } catch (error) {
      console.error("Error updating driver:", error.message);
      res.status(500).json({ success: false, message: "Server error" });
    }
  },
  loginDriver,
  getMe,
  addMyVehicle,
  makeMyVehiclePrimary,
  removeMyVehicle,
  updateMyStatus,
  updateMyProfile,
};
