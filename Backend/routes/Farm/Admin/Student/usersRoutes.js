
const express = require('express');
const {
  listStudents,
  getStudentDetail,
  toggleActivation
} = require('../../../../controllers/Farm/Admin/Student/users.controller.js');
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

router.get('/', userAuth, requireAdminRole, listStudents);
router.get('/:id', userAuth, requireAdminRole, getStudentDetail);
router.patch('/:id/activate', userAuth, requireAdminRole, toggleActivation);

module.exports = router;
