
const LabTour = require('../../../../models/Farm/Student/LabTour');
const LabTourBooking = require('../../../../models/Farm/Student/LabTourBooking');
const mongoose = require('mongoose');


const getAllLabTours = async (req, res) => {
  try {
    // Extract query parameters
    const { 
      search, 
      showArchived = 'false',
      startDateMin,
      startDateMax,
      sort = 'startDate', 
      order = 'asc', 
      page = 1, 
      limit = 10 
    } = req.query;
    
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    
    // Build query
    const query = {};
    
    // Filter by archived status
    if (showArchived === 'false') {
      query.archived = false;
    } else if (showArchived === 'true') {
      query.archived = true;
    }
    
    // Filter by date range if provided
    if (startDateMin || startDateMax) {
      query.startDate = {};
      if (startDateMin) {
        query.startDate.$gte = new Date(startDateMin);
      }
      if (startDateMax) {
        query.startDate.$lte = new Date(startDateMax);
      }
    }
    
    // Add search if provided
    if (search) {
      query.$text = { $search: search };
    }
    
    // Determine sort order
    const sortOptions = {};
    sortOptions[sort] = order === 'desc' ? -1 : 1;
    
    // Get total count for pagination
    const total = await LabTour.countDocuments(query);
    
    // Get tours with pagination
    const tours = await LabTour.find(query)
      .sort(sortOptions)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    
    // For each tour, include booking information
    const toursWithBookingInfo = await Promise.all(tours.map(async (tour) => {
      // Count existing bookings for this tour
      const bookingsCount = await LabTourBooking.countDocuments({ 
        tour: tour._id,
        status: { $ne: 'CANCELLED' } // Don't count cancelled bookings
      });
      
      const pendingCount = await LabTourBooking.countDocuments({
        tour: tour._id,
        status: 'PENDING'
      });
      
      const confirmedCount = await LabTourBooking.countDocuments({
        tour: tour._id,
        status: 'CONFIRMED'
      });
      
      // Calculate available spots
      const availableSpots = Math.max(0, tour.capacity - bookingsCount);
      
      // Convert to plain object to add properties
      const tourObj = tour.toObject();
      return {
        ...tourObj,
        bookingsCount,
        pendingCount,
        confirmedCount,
        availableSpots,
        isFull: availableSpots === 0
      };
    }));
    
    return res.json({
      success: true,
      tours: toursWithBookingInfo,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        pages: Math.ceil(total / limitNumber)
      }
    });
  } catch (error) {
    console.error('Error in getAllLabTours:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const getLabTourById = async (req, res) => {
  try {
    const tourId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(tourId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid tour ID format' 
      });
    }
    
    const tour = await LabTour.findById(tourId);
    
    if (!tour) {
      return res.status(404).json({ 
        success: false, 
        message: 'Lab tour not found' 
      });
    }
    
    // Get booking statistics
    const bookingsCount = await LabTourBooking.countDocuments({ 
      tour: tour._id,
      status: { $ne: 'CANCELLED' }
    });
    
    const pendingCount = await LabTourBooking.countDocuments({
      tour: tour._id,
      status: 'PENDING'
    });
    
    const confirmedCount = await LabTourBooking.countDocuments({
      tour: tour._id,
      status: 'CONFIRMED'
    });
    
    // Get list of bookings for this tour
    const bookings = await LabTourBooking.find({ tour: tour._id })
      .populate('student', 'first_name last_name email')
      .sort({ date: 1 });
    
    // Calculate available spots
    const availableSpots = Math.max(0, tour.capacity - bookingsCount);
    
    // Add additional info to tour object
    const tourWithDetails = {
      ...tour.toObject(),
      bookingsCount,
      pendingCount,
      confirmedCount,
      availableSpots,
      isFull: availableSpots === 0,
      bookings
    };
    
    return res.json({
      success: true,
      tour: tourWithDetails
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const createLabTour = async (req, res) => {
  try {
    const { title, description, location, startDate, endDate, capacity } = req.body;
    
    // Validate required fields
    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Title is required'
      });
    }
    
    // Create new tour
    const tour = new LabTour({
      title,
      description,
      location,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      capacity: capacity || 20,
      createdBy: req.user.id,
      updatedBy: req.user.id
    });
    
    await tour.save();
    
    return res.status(201).json({
      success: true,
      message: 'Lab tour created successfully',
      tour
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


const updateLabTour = async (req, res) => {
  try {
    const tourId = req.params.id;
    const { title, description, location, startDate, endDate, capacity } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(tourId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid tour ID format' 
      });
    }
    
    // Find the tour
    const tour = await LabTour.findById(tourId);
    
    if (!tour) {
      return res.status(404).json({ 
        success: false, 
        message: 'Lab tour not found' 
      });
    }
    
    // Update fields
    if (title) tour.title = title;
    if (description !== undefined) tour.description = description;
    if (location !== undefined) tour.location = location;
    if (startDate) tour.startDate = new Date(startDate);
    if (endDate) tour.endDate = new Date(endDate);
    if (capacity !== undefined) tour.capacity = capacity;
    
    // Track who updated it
    tour.updatedBy = req.user.id;
    
    await tour.save();
    
    return res.json({
      success: true,
      message: 'Lab tour updated successfully',
      tour
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const toggleArchiveStatus = async (req, res) => {
  try {
    const tourId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(tourId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid tour ID format' 
      });
    }
    
    const tour = await LabTour.findById(tourId);
    
    if (!tour) {
      return res.status(404).json({ 
        success: false, 
        message: 'Lab tour not found' 
      });
    }
    
    // Toggle archived status
    tour.archived = !tour.archived;
    tour.updatedBy = req.user.id;
    
    await tour.save();
    
    return res.json({
      success: true,
      message: `Lab tour ${tour.archived ? 'archived' : 'unarchived'} successfully`,
      tour
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const deleteLabTour = async (req, res) => {
  try {
    const tourId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(tourId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid tour ID format' 
      });
    }
    
    // Check if there are any bookings for this tour
    const bookingsCount = await LabTourBooking.countDocuments({ tour: tourId });
    
    if (bookingsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete tour with ${bookingsCount} bookings. Archive it instead.`
      });
    }
    
    const tour = await LabTour.findById(tourId);
    
    if (!tour) {
      return res.status(404).json({ 
        success: false, 
        message: 'Lab tour not found' 
      });
    }
    
    await tour.deleteOne();
    
    return res.json({
      success: true,
      message: 'Lab tour deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

module.exports = {
  getAllLabTours,
  getLabTourById,
  createLabTour,
  updateLabTour,
  toggleArchiveStatus,
  deleteLabTour
};
