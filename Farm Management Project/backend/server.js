const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");

dotenv.config();

const { connectDB } = require("./config/db.js");
const authRoutes = require("./routes/authRoutes.js");
const orderRoutes = require("./routes/order.route.js");
const driverRoutes = require("./routes/driver.route.js");
const adminDashboardRoutes = require("./routes/Admin/dashboardRoutes.js");
const adminStudentUsersRoutes = require("./routes/Admin/Student/usersRoutes.js");
const adminStudentBookingRoutes = require("./routes/Admin/Student/bookingRoutes.js");
const adminStudentFeedbackRoutes = require("./routes/Admin/Student/feedbackRoutes.js");
const adminStudentLiveSessionRoutes = require("./routes/Admin/Student/livesessionRoutes.js");
const adminStudentLabTourRoutes = require("./routes/Admin/Student/labtourRoutes.js");
const adminStudentMaterialRoutes = require("./routes/Admin/Student/materialRoutes.js");
const adminStudentEnrollmentRoutes = require("./routes/Admin/Student/enrollmentRoutes.js");
const adminStudentReportsRoutes = require("./routes/Admin/Student/reportsRoutes.js");
const adminStudentProfileRoutes = require("./routes/Admin/Student/profileRoutes.js");

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      console.warn(`[cors] blocked origin: ${origin}`);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/drivers", driverRoutes);

app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/admin/student/users", adminStudentUsersRoutes);
app.use("/api/admin/student/bookings", adminStudentBookingRoutes);
app.use("/api/admin/student/feedback", adminStudentFeedbackRoutes);
app.use("/api/admin/student/livesessions", adminStudentLiveSessionRoutes);
app.use("/api/admin/student/labtours", adminStudentLabTourRoutes);
app.use("/api/admin/student/materials", adminStudentMaterialRoutes);
app.use("/api/admin/student/enrollments", adminStudentEnrollmentRoutes);
app.use("/api/admin/student/reports", adminStudentReportsRoutes);
app.use("/api/admin/student/profile", adminStudentProfileRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Not Found" });
});

const PORT = process.env.PORT || 8070;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server started at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to connect to MongoDB", error);
    process.exit(1);
  });
