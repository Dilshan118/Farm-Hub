
const Student = require('../../../../models/Farm/Student/Users.js');


const listStudents = async (req, res) => {
  try {
    // Parse query parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortField = req.query.sortField || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const search = req.query.search || '';
    const isActive = req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined;

    // Build filter object
    const filter = {};
    
    // Add search if provided
    if (search) {
      filter.$or = [
        { first_name: { $regex: search, $options: 'i' } },
        { last_name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    
    // Add active filter if specified
    if (isActive !== undefined) {
      filter.isActive = isActive;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Build sort object
    const sort = {};
    sort[sortField] = sortOrder;

    // Execute query with pagination
    const students = await Student.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select('-password -verifyOTP -verifyOTPExpireAt -resetOTP -resetOTPExpireAt');
    
    // Get total count for pagination
    const totalStudents = await Student.countDocuments(filter);
    
    // Return response
    return res.json({
      success: true,
      data: {
        students,
        pagination: {
          total: totalStudents,
          page,
          limit,
          pages: Math.ceil(totalStudents / limit)
        }
      }
    });
  } catch (error) {
    console.error('Error listing students:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve students',
      error: error.message
    });
  }
};


const getStudentDetail = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Student ID is required'
      });
    }
    
    // Find student by ID
    const student = await Student.findById(id)
      .select('-password -verifyOTP -verifyOTPExpireAt -resetOTP -resetOTPExpireAt');
    
    // If student doesn't exist
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Return student details
    return res.json({
      success: true,
      data: student
    });
  } catch (error) {
    console.error('Error fetching student details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve student details',
      error: error.message
    });
  }
};


const toggleActivation = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    
    // Validate parameters
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Student ID is required'
      });
    }
    
    if (isActive === undefined) {
      return res.status(400).json({
        success: false,
        message: 'isActive status is required'
      });
    }
    
    // Convert to boolean if needed
    const activeStatus = typeof isActive === 'boolean' ? isActive : isActive === 'true';
    
    // Update student status
    const student = await Student.findByIdAndUpdate(
      id,
      { $set: { isActive: activeStatus } },
      { new: true, runValidators: true }
    ).select('-password -verifyOTP -verifyOTPExpireAt -resetOTP -resetOTPExpireAt');
    
    // If student doesn't exist
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Return updated student
    return res.json({
      success: true,
      message: `Student account ${activeStatus ? 'activated' : 'deactivated'} successfully`,
      data: student
    });
  } catch (error) {
    console.error('Error toggling student activation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update student status',
      error: error.message
    });
  }
};

module.exports = {
  listStudents,
  getStudentDetail,
  toggleActivation
};
