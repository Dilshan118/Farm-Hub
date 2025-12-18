
const LabTourBooking = require('../../../../models/Farm/Student/LabTourBooking');
const LabTour = require('../../../../models/Farm/Student/LabTour');
const Student = require('../../../../models/Farm/Student/Users');
const mongoose = require('mongoose');


const getAllBookings = async (req, res) => {
  try {
    // Extract query parameters
    const { 
      status, 
      studentId, 
      tourId, 
      startDate,
      endDate,
      sort = 'date', 
      order = 'asc', 
      page = 1, 
      limit = 10 
    } = req.query;
    
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    
    // Build query
    const query = {};
    
    // Filter by status if provided
    if (status) {
      query.status = status.toUpperCase();
    }
    
    // Filter by student if provided
    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      query.student = studentId;
    }
    
    // Filter by tour if provided
    if (tourId && mongoose.Types.ObjectId.isValid(tourId)) {
      query.tour = tourId;
    }
    
    // Filter by date range if provided
    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        query.date.$gte = new Date(startDate);
      }
      if (endDate) {
        query.date.$lte = new Date(endDate);
      }
    }
    
    // Determine sort order
    const sortOptions = {};
    sortOptions[sort] = order === 'desc' ? -1 : 1;
    
    // Get total count for pagination
    const total = await LabTourBooking.countDocuments(query);
    
    // Debug database status
    console.log(`Found ${total} bookings matching the query criteria`);
    
    // Get bookings with pagination
    const bookings = await LabTourBooking.find(query)
      .populate('tour', 'title description location startDate endDate capacity')
      .populate('student', 'first_name last_name email')
      .sort(sortOptions)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    
    console.log(`Returning ${bookings.length} bookings for page ${pageNumber}`);
    
    return res.json({
      success: true,
      bookings,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        pages: Math.ceil(total / limitNumber)
      }
    });
  } catch (error) {
    console.error('Error in getAllBookings:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const getBookingById = async (req, res) => {
  try {
    const bookingId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid booking ID format' 
      });
    }
    
    const booking = await LabTourBooking.findById(bookingId)
      .populate('tour', 'title description location startDate endDate capacity')
      .populate('student', 'first_name last_name email');
    
    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }
    
    return res.json({
      success: true,
      booking
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const updateBookingStatus = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { status } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid booking ID format' 
      });
    }
    
    if (!status || !['PENDING', 'CONFIRMED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid status. Must be PENDING, CONFIRMED, or CANCELLED' 
      });
    }
    
    const booking = await LabTourBooking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    const oldStatus = booking.status;
    const newStatus = status;
    
    // Update booking status
    booking.status = status;
    await booking.save();

    return res.json({
      success: true,
      message: `Booking status updated to ${status}`,
      booking
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const deleteBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid booking ID format' 
      });
    }
    
    const booking = await LabTourBooking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    // If the booking was confirmed, decrease the tour's booking count
    // Note: We don't need to update the stored count since we calculate it dynamically
    
    await booking.deleteOne();
    
    return res.json({
      success: true,
      message: 'Booking deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

// Create a test booking for debugging
const createTestBooking = async (req, res) => {
  try {
    // Get a tour
    const tour = await LabTour.findOne({ archived: false });
    
    if (!tour) {
      return res.status(404).json({
        success: false,
        message: 'No tours available for booking'
      });
    }
    
    // Create the booking
    const booking = new LabTourBooking({
      tour: tour._id,
      student: req.user.id,
      date: tour.startDate,
      status: 'CONFIRMED',
      notes: 'Test booking created for debugging'
    });
    
    await booking.save();
    
    return res.status(201).json({
      success: true,
      message: 'Test booking created successfully',
      booking
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  deleteBooking,
  createTestBooking
};
