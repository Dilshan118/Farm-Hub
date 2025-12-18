const express = require('express');
const { getProfile, updateProfile, deleteProfile } = require('../../../../controllers/Farm/Admin/Student/profile.controller');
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

router.get('/:userId', userAuth, requireAdminRole, getProfile);
router.put('/:userId', userAuth, requireAdminRole, updateProfile);
router.delete('/:userId', userAuth, requireAdminRole, deleteProfile);
module.exports = router;
