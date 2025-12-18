
const mongoose = require('mongoose');
const Enrollment = require('../../../../models/Farm/Student/Enrollment');
const Student = require('../../../../models/Farm/Student/Users');


const listEnrollments = async (req, res) => {
  try {
    // Extract query parameters
    const {
      student,
      course,
      courseModel,
      status,
      sort = 'createdAt',
      order = 'desc',
      page = 1,
      limit = 10
    } = req.query;

    // Build query
    const query = {};
    
    // Add filters if provided
    if (student) {
      query.student = mongoose.Types.ObjectId.isValid(student) ? student : null;
    }
    
    if (course) {
      query.course = mongoose.Types.ObjectId.isValid(course) ? course : null;
    }
    
    if (courseModel) {
      query.courseModel = courseModel;
    }
    
    if (status) {
      query.status = status.toUpperCase();
    }
    
    // Calculate pagination
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;
    
    // Set up sort options
    const sortOptions = {};
    sortOptions[sort] = order === 'desc' ? -1 : 1;
    
    // Count total documents for pagination
    const total = await Enrollment.countDocuments(query);
    
    // Execute query with population
    const enrollments = await Enrollment.find(query)
      .populate('student', 'fullName email department year')
      .populate('course')
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNumber);
    
    return res.status(200).json({
      success: true,
      count: enrollments.length,
      total,
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber)
      },
      data: enrollments
    });
  } catch (error) {
    console.error('Error listing enrollments:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

const forceEnroll = async (req, res) => {
  try {
    const { student, course, courseModel = 'Course', status = 'ENROLLED' } = req.body;
    
    // Validate required fields
    if (!student || !course) {
      return res.status(400).json({
        success: false,
        message: 'Student ID and Course ID are required'
      });
    }
    
    // Check if student exists
    if (!mongoose.Types.ObjectId.isValid(student)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID'
      });
    }
    
    const studentExists = await Student.findById(student);
    if (!studentExists) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Check if course ID is valid
    if (!mongoose.Types.ObjectId.isValid(course)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid course ID'
      });
    }
    
    // Check if enrollment already exists
    const existingEnrollment = await Enrollment.findOne({
      student,
      course
    });
    
    if (existingEnrollment) {
      // Update status if enrollment exists
      existingEnrollment.status = status;
      await existingEnrollment.save();
      
      return res.status(200).json({
        success: true,
        message: 'Enrollment status updated',
        data: existingEnrollment,
        updated: true
      });
    }
    
    // Create new enrollment
    const enrollment = new Enrollment({
      student,
      course,
      courseModel,
      status
    });
    
    await enrollment.save();
    
    return res.status(201).json({
      success: true,
      message: 'Student enrolled successfully',
      data: enrollment,
      created: true
    });
  } catch (error) {
    console.error('Error enrolling student:', error);
    
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Student is already enrolled in this course',
        error: 'Duplicate enrollment'
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
const forceDrop = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate enrollment ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid enrollment ID'
      });
    }
    
    // Find enrollment
    const enrollment = await Enrollment.findById(id);
    
    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment not found'
      });
    }
    

    await enrollment.deleteOne();
    
  
    return res.status(200).json({
      success: true,
      message: 'Enrollment dropped successfully'
    });
  } catch (error) {
    console.error('Error dropping enrollment:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

module.exports = {
  listEnrollments,
  forceEnroll,
  forceDrop
};