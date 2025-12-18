const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    type: { type: String, default: "" },
    number: { type: String, required: true },
    maxCapacityKg: { type: Number, default: null },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: true, timestamps: true },
);

const driverSchema = new mongoose.Schema(
  {
    driverCode: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    licenseNumber: { type: String, required: true, unique: true },
    vehicleType: { type: String, default: "" },
    vehicleNumber: { type: String, default: "" },
    vehicles: [vehicleSchema],
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    passwordHash: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
  },
);

const Driver = mongoose.model("Driver", driverSchema);

module.exports = Driver;
