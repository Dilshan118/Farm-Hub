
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
  listMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial
} = require('../../../../controllers/Farm/Admin/Student/material.controller');


router.get('/', userAuth, requireAdminRole, listMaterials);
router.get('/:id', userAuth, requireAdminRole, getMaterialById);
router.post('/', userAuth, requireAdminRole, createMaterial);
router.put('/:id', userAuth, requireAdminRole, updateMaterial);
router.delete('/:id', userAuth, requireAdminRole, deleteMaterial);

module.exports = router;
