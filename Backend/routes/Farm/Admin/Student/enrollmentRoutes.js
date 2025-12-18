const express = require('express');
const { listEnrollments, forceEnroll, forceDrop } = require('../../../../controllers/Farm/Admin/Student/enrollment.controller');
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

router.get('/', userAuth, requireAdminRole, listEnrollments);
router.post('/', userAuth, requireAdminRole, forceEnroll);
router.delete('/:id', userAuth, requireAdminRole, forceDrop);
module.exports = router;
