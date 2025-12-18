
const mongoose = require('mongoose');
const LiveSession = require('../../../../models/Farm/Student/LiveSession');
const Student = require('../../../../models/Farm/Student/Users');


const listSessions = async (req, res) => {
  try {
    // Extract query parameters
    const { 
      instructor,
      timeframe = 'all', // all, upcoming, past
      search, 
      sort = 'startTime', 
      order = 'asc', 
      page = 1, 
      limit = 10 
    } = req.query;
    
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    
    // Build query
    const query = {};
    
    // Filter by instructor if provided
    if (instructor) {
      query.instructor = { $regex: instructor, $options: 'i' };
    }
    
    // Filter by timeframe
    const now = new Date();
    if (timeframe === 'upcoming') {
      query.startTime = { $gt: now };
    } else if (timeframe === 'past') {
      query.startTime = { $lt: now };
    }
    
    // Add search if provided
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      query.$or = [
        { title: searchRegex },
        { description: searchRegex },
        { instructor: searchRegex }
      ];
    }
    
    // Determine sort order
    const sortOptions = {};
    sortOptions[sort] = order === 'desc' ? -1 : 1;
    
    // Get total count for pagination
    const total = await LiveSession.countDocuments(query);
    
    // Get sessions with pagination
    const sessions = await LiveSession.find(query)
      .sort(sortOptions)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    
    // For each session, include participant information
    const sessionsWithParticipantCounts = sessions.map(session => {
      const participantCount = session.participants ? session.participants.length : 0;
      return {
        ...session.toObject(),
        participantCount,
        spotsAvailable: Math.max(0, session.capacity - participantCount),
        isFull: participantCount >= session.capacity
      };
    });
    
    return res.json({
      success: true,
      sessions: sessionsWithParticipantCounts,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        pages: Math.ceil(total / limitNumber)
      }
    });
  } catch (error) {
    console.error('Error in listSessions:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const getSessionById = async (req, res) => {
  try {
    const sessionId = req.params.id;
    
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid session ID format' 
      });
    }
    
    const session = await LiveSession.findById(sessionId)
      .populate('participants', 'first_name last_name email');
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    const participantCount = session.participants ? session.participants.length : 0;
    const sessionWithDetails = {
      ...session.toObject(),
      participantCount,
      spotsAvailable: Math.max(0, session.capacity - participantCount),
      isFull: participantCount >= session.capacity
    };
    
    return res.json({
      success: true,
      session: sessionWithDetails
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const createSession = async (req, res) => {
  try {
    const { title, description, instructor, startTime, endTime, capacity } = req.body;
    
    // Validate required fields
    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Title is required'
      });
    }
    
    if (!startTime) {
      return res.status(400).json({
        success: false,
        message: 'Start time is required'
      });
    }
    
    // Create new session
    const session = new LiveSession({
      title,
      description,
      instructor,
      startTime: new Date(startTime),
      endTime: endTime ? new Date(endTime) : undefined,
      capacity: capacity || 50,
      participants: []
    });
    
    await session.save();
    
    return res.status(201).json({
      success: true,
      message: 'Live session created successfully',
      session
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


const updateSession = async (req, res) => {
  try {
    const sessionId = req.params.id;
    const { title, description, instructor, startTime, endTime, capacity } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid session ID format' 
      });
    }
    
    // Find the session
    const session = await LiveSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    // Update fields
    if (title) session.title = title;
    if (description !== undefined) session.description = description;
    if (instructor !== undefined) session.instructor = instructor;
    if (startTime) session.startTime = new Date(startTime);
    if (endTime) session.endTime = new Date(endTime);
    if (capacity !== undefined) {
      // If reducing capacity, ensure it's not less than current participants
      const participantCount = session.participants ? session.participants.length : 0;
      if (capacity < participantCount) {
        return res.status(400).json({
          success: false,
          message: `Cannot reduce capacity below current participant count (${participantCount})`
        });
      }
      session.capacity = capacity;
    }
    
    await session.save();
    
    return res.json({
      success: true,
      message: 'Live session updated successfully',
      session
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const deleteSession = async (req, res) => {
  try {
    const sessionId = req.params.id;
    const { force } = req.query; // Allow force deletion with ?force=true
    
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid session ID format' 
      });
    }
    
    const session = await LiveSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    // Check if session has participants
    const participantCount = session.participants ? session.participants.length : 0;
    if (participantCount > 0 && force !== 'true') {
      return res.status(400).json({
        success: false,
        message: `Cannot delete session with ${participantCount} participants. Use ?force=true to force delete or remove participants first.`,
        participantCount
      });
    }
    
    await session.deleteOne();
    
    return res.json({
      success: true,
      message: participantCount > 0 
        ? `Live session deleted successfully. ${participantCount} participants were removed.`
        : 'Live session deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const adjustCapacity = async (req, res) => {
  try {
    const sessionId = req.params.id;
    const { capacity } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid session ID format' 
      });
    }
    
    if (capacity === undefined || !Number.isInteger(Number(capacity)) || Number(capacity) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Capacity must be a non-negative integer'
      });
    }
    
    const session = await LiveSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    // Check if capacity is less than current participants
    const participantCount = session.participants ? session.participants.length : 0;
    if (capacity < participantCount) {
      return res.status(400).json({
        success: false,
        message: `Cannot reduce capacity below current participant count (${participantCount})`
      });
    }
    
    // Update capacity
    session.capacity = capacity;
    await session.save();
    
    return res.json({
      success: true,
      message: `Capacity updated to ${capacity}`,
      session: {
        ...session.toObject(),
        participantCount,
        spotsAvailable: capacity - participantCount
      }
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const addParticipant = async (req, res) => {
  try {
    const sessionId = req.params.id;
    const { studentId } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(sessionId) || !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid ID format' 
      });
    }
    
    // Find the session
    const session = await LiveSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    // Find the student
    const student = await Student.findById(studentId);
    
    if (!student) {
      return res.status(404).json({ 
        success: false, 
        message: 'Student not found' 
      });
    }
    
    // Check if session is full
    const participantCount = session.participants ? session.participants.length : 0;
    if (participantCount >= session.capacity) {
      return res.status(400).json({
        success: false,
        message: 'This session is already at full capacity'
      });
    }
    
    // Check if student is already enrolled
    if (session.participants && session.participants.some(id => id.toString() === studentId)) {
      return res.status(400).json({
        success: false,
        message: 'Student is already enrolled in this session'
      });
    }
    
    // Add student to participants
    session.participants = session.participants || [];
    session.participants.push(studentId);
    
    await session.save();
    
    // If Student model has liveSessions field, update it
    if (typeof student.liveSessions !== 'undefined') {
      student.liveSessions = student.liveSessions || [];
      student.liveSessions.push(sessionId);
      await student.save();
    }
    
    return res.json({
      success: true,
      message: 'Participant added successfully',
      session: {
        ...session.toObject(),
        participantCount: session.participants.length,
        spotsAvailable: session.capacity - session.participants.length
      }
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};


const removeParticipant = async (req, res) => {
  try {
    const sessionId = req.params.id;
    const { studentId } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(sessionId) || !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid ID format' 
      });
    }
    
    // Find the session
    const session = await LiveSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Live session not found' 
      });
    }
    
    // Check if student is enrolled
    if (!session.participants || !session.participants.some(id => id.toString() === studentId)) {
      return res.status(400).json({
        success: false,
        message: 'Student is not enrolled in this session'
      });
    }
    
    // Remove student from participants
    session.participants = session.participants.filter(id => id.toString() !== studentId);
    
    await session.save();
    
    // If Student model has liveSessions field, update it
    const student = await Student.findById(studentId);
    if (student && typeof student.liveSessions !== 'undefined') {
      student.liveSessions = student.liveSessions.filter(id => id.toString() !== sessionId);
      await student.save();
    }
    
    return res.json({
      success: true,
      message: 'Participant removed successfully',
      session: {
        ...session.toObject(),
        participantCount: session.participants.length,
        spotsAvailable: session.capacity - session.participants.length
      }
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

module.exports = {
  listSessions,
  getSessionById,
  createSession,
  updateSession,
  deleteSession,
  adjustCapacity,
  addParticipant,
  removeParticipant
};
