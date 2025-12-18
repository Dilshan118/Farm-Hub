const express = require('express');
const router = express.Router();
const { userAuth } = require('../../../middleware/Farm/userAuth');
const getAdminMetrics = require('../../../controllers/Farm/Admin/dashboard.controller');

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

router.get('/metrics', userAuth, requireAdminRole, getAdminMetrics);

module.exports = router;
