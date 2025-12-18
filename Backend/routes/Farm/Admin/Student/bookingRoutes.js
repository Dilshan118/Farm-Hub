const express = require('express');
const router = express.Router();

// Simple admin role check middleware
const requireAdminRole = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }
  
  if (req.user.role !== 'student-admin') {
    return res.status(403).json({ success: false, message: "Admin access required" });
  }
  
  next();
};
const { userAuth } = require('../../../../middleware/Farm/userAuth');
const { 
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  deleteBooking
} = require('../../../../controllers/Farm/Admin/Student/booking.controller');


router.get('/', userAuth, requireAdminRole, getAllBookings);
router.get('/:id', userAuth, requireAdminRole, getBookingById);
router.patch('/:id/status', userAuth, requireAdminRole, updateBookingStatus);
router.delete('/:id', userAuth, requireAdminRole, deleteBooking);

module.exports = router;
