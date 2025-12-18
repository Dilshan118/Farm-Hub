
const Student = require('../../../../models/Farm/Student/Users.js');


const getProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID is required' 
      });
    }
    
    // Find student by ID
    const student = await Student.findById(userId);
    
    // If student doesn't exist
    if (!student) {
      return res.status(404).json({ 
        success: false, 
        message: 'Student profile not found' 
      });
    }
    
    // Return student profile data
    return res.json({
      success: true,
      data: {
        id: student._id,
        first_name: student.first_name,
        last_name: student.last_name,
        email: student.email,
        contact: student.contact,
        course: student.course,
        isAccountVerified: student.isAccountVerified,
        // Exclude password, OTPs, and other sensitive fields
      }
    });
  } catch (error) {
    console.error('Error fetching student profile:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to retrieve profile',
      error: error.message
    });
  }
};


const updateProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID is required' 
      });
    }
    
    // Get fields that are allowed to be updated
    const { first_name, last_name, email, contact, course, isAccountVerified } = req.body;
    
    // Create update object with only provided fields
    const updateData = {};
    if (first_name) updateData.first_name = first_name;
    if (last_name) updateData.last_name = last_name;
    if (email) updateData.email = email;
    if (contact) updateData.contact = contact;
    if (course) updateData.course = course;
    if (isAccountVerified !== undefined) updateData.isAccountVerified = isAccountVerified;
    
    // If no fields to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update'
      });
    }
    
    // Find and update the student profile
    const student = await Student.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true, runValidators: true } // Return updated document and run schema validators
    );
    
    // If student doesn't exist
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found'
      });
    }
    
    // Return updated profile
    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: student._id,
        first_name: student.first_name,
        last_name: student.last_name,
        email: student.email,
        contact: student.contact,
        course: student.course,
        isAccountVerified: student.isAccountVerified,
      }
    });
  } catch (error) {
    console.error('Error updating student profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: error.message
    });
  }
};


const deleteProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID is required' 
      });
    }
    
    // Find and delete the student
    const student = await Student.findByIdAndDelete(userId);
    
    // If student doesn't exist
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found'
      });
    }
    
    return res.json({
      success: true,
      message: 'Student profile deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting student profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete profile',
      error: error.message
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  deleteProfile
};
