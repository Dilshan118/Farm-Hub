const mongoose = require('mongoose');
const LearningMaterial = require('../../../../models/Farm/Student/LearningMaterial');


const listMaterials = async (req, res) => {
  try {
    // Extract query parameters
    const { 
      type,
      visibility,
      department,
      year,
      search, 
      sort = 'createdAt', 
      order = 'desc', 
      page = 1, 
      limit = 10 
    } = req.query;
    
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    
    // Build query
    const query = {};
    
    // Filter by type if provided
    if (type) {
      query.type = type.toUpperCase();
    }
    
    // Filter by visibility if provided
    if (visibility) {
      query.visibility = visibility.toUpperCase();
    }
    
    // Filter by department if provided
    if (department) {
      query.department = department;
    }
    
    // Filter by year if provided
    if (year) {
      query.year = parseInt(year);
    }
    
    // Add search if provided
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { tags: searchRegex }
      ];
    }
    
    // Determine sort order
    const sortOptions = {};
    sortOptions[sort] = order === 'desc' ? -1 : 1;
    
    // Get total count for pagination
    const total = await LearningMaterial.countDocuments(query);
    
    // Get materials with pagination
    const materials = await LearningMaterial.find(query)
      .sort(sortOptions)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    
    return res.json({
      success: true,
      materials,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        pages: Math.ceil(total / limitNumber)
      }
    });
  } catch (error) {
    console.error('Error in listMaterials:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const getMaterialById = async (req, res) => {
  try {
    const materialId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(materialId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid material ID format' 
      });
    }
    
    const material = await LearningMaterial.findById(materialId);
    
    if (!material) {
      return res.status(404).json({ 
        success: false, 
        message: 'Learning material not found' 
      });
    }
    
    return res.json({
      success: true,
      material
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const createMaterial = async (req, res) => {
  try {
    const { 
      title, 
      description, 
      type, 
      link, 
      fileUrl, 
      tags, 
      visibility, 
      department, 
      year 
    } = req.body;
    
    // Validate required fields
    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Title is required'
      });
    }
    
    // Validate type if provided
    if (type && !['FILE', 'LINK', 'VIDEO', 'DOC', 'OTHER'].includes(type.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid material type. Must be FILE, LINK, VIDEO, DOC, or OTHER'
      });
    }
    
    // Validate visibility if provided
    if (visibility && !['PUBLIC', 'DEPARTMENT', 'YEAR', 'PRIVATE'].includes(visibility.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visibility. Must be PUBLIC, DEPARTMENT, YEAR, or PRIVATE'
      });
    }
    
    // Create new material
    const material = new LearningMaterial({
      title,
      description,
      type: type ? type.toUpperCase() : 'OTHER',
      link,
      fileUrl,
      tags: tags || [],
      visibility: visibility ? visibility.toUpperCase() : 'PUBLIC',
      department,
      year: year ? parseInt(year) : undefined
    });
    
    await material.save();
    
    return res.status(201).json({
      success: true,
      message: 'Learning material created successfully',
      material
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const updateMaterial = async (req, res) => {
  try {
    const materialId = req.params.id;
    const { 
      title, 
      description, 
      type, 
      link, 
      fileUrl, 
      tags, 
      visibility, 
      department, 
      year 
    } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(materialId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid material ID format' 
      });
    }
    
    // Find the material
    const material = await LearningMaterial.findById(materialId);
    
    if (!material) {
      return res.status(404).json({ 
        success: false, 
        message: 'Learning material not found' 
      });
    }
    
    // Validate type if provided
    if (type && !['FILE', 'LINK', 'VIDEO', 'DOC', 'OTHER'].includes(type.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid material type. Must be FILE, LINK, VIDEO, DOC, or OTHER'
      });
    }
    
    // Validate visibility if provided
    if (visibility && !['PUBLIC', 'DEPARTMENT', 'YEAR', 'PRIVATE'].includes(visibility.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visibility. Must be PUBLIC, DEPARTMENT, YEAR, or PRIVATE'
      });
    }
    
    // Update fields
    if (title) material.title = title;
    if (description !== undefined) material.description = description;
    if (type) material.type = type.toUpperCase();
    if (link !== undefined) material.link = link;
    if (fileUrl !== undefined) material.fileUrl = fileUrl;
    if (tags) material.tags = tags;
    if (visibility) material.visibility = visibility.toUpperCase();
    if (department !== undefined) material.department = department;
    if (year !== undefined) material.year = year ? parseInt(year) : undefined;
    
    await material.save();
    
    return res.json({
      success: true,
      message: 'Learning material updated successfully',
      material
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

const deleteMaterial = async (req, res) => {
  try {
    const materialId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(materialId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid material ID format' 
      });
    }
    
    const material = await LearningMaterial.findById(materialId);
    
    if (!material) {
      return res.status(404).json({ 
        success: false, 
        message: 'Learning material not found' 
      });
    }
    
    await material.deleteOne();
    
    return res.json({
      success: true,
      message: 'Learning material deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

module.exports = {
  listMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial
};
