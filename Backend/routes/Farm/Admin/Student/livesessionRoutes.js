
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
  listSessions,
  getSessionById,
  createSession,
  updateSession,
  deleteSession,
  adjustCapacity,
  addParticipant,
  removeParticipant
} = require('../../../../controllers/Farm/Admin/Student/livesession.controller');


router.get('/', userAuth, requireAdminRole, listSessions);
router.get('/:id', userAuth, requireAdminRole, getSessionById);
router.post('/', userAuth, requireAdminRole, createSession);
router.put('/:id', userAuth, requireAdminRole, updateSession);
router.delete('/:id', userAuth, requireAdminRole, deleteSession);
router.patch('/:id/capacity', userAuth, requireAdminRole, adjustCapacity);
router.patch('/:id/add-participant', userAuth, requireAdminRole, addParticipant);
router.patch('/:id/remove-participant', userAuth, requireAdminRole, removeParticipant);

module.exports = router;
