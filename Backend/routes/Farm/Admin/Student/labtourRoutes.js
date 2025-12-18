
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
  getAllLabTours,
  getLabTourById,
  createLabTour,
  updateLabTour,
  toggleArchiveStatus,
  deleteLabTour
} = require('../../../../controllers/Farm/Admin/Student/labtour.controller');

router.get('/', userAuth, requireAdminRole, getAllLabTours);
router.get('/:id', userAuth, requireAdminRole, getLabTourById);
router.post('/', userAuth, requireAdminRole, createLabTour);
router.put('/:id', userAuth, requireAdminRole, updateLabTour);
router.patch('/:id/archive', userAuth, requireAdminRole, toggleArchiveStatus);
router.delete('/:id', userAuth, requireAdminRole, deleteLabTour);

module.exports = router;
