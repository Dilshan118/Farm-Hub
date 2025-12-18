const express = require('express');
const { 
    getAllFeedback, 
    getFeedbackById, 
    getFeedbackByStudent,
    toggleVisibility, 
    deleteFeedback,
    getFeedbackStats
} = require('../../../../controllers/Farm/Admin/Student/feedback.controller');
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

router.get('/stats', userAuth, requireAdminRole, getFeedbackStats);
router.get('/student/:studentId', userAuth, requireAdminRole, getFeedbackByStudent);
router.get('/', userAuth, requireAdminRole, getAllFeedback);
router.get('/:id', userAuth, requireAdminRole, getFeedbackById);
router.delete('/:id', userAuth, requireAdminRole, deleteFeedback);
router.patch('/:id/hide', userAuth, requireAdminRole, toggleVisibility);

module.exports = router;
