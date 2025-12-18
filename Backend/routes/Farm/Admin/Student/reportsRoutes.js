
const express = require('express');
const { overview, activity } = require('../../../../controllers/Farm/Admin/Student/reports.controller.js');
const { userAuth } = require('../../../../middleware/Farm/userAuth');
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


router.get('/overview', userAuth, requireAdminRole, overview);
router.get('/activity', userAuth, requireAdminRole, activity);

module.exports = router;
