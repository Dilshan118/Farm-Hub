const Student = require('../../models/Student/Users');
const LabTourBooking = require('../../models/Student/LabTourBooking');
const Feedback = require('../../models/Student/Feedback');
const LiveSession = require('../../models/Student/LiveSession');
const LearningMaterial = require('../../models/Student/LearningMaterial');

const getAdminMetrics = async (req, res) => {
  try {
    const [studentCount, bookingCount, feedbackCount, sessionCount, materialCount] = await Promise.all([
      Student.countDocuments(),
      LabTourBooking.countDocuments(),
      Feedback.countDocuments(),
      LiveSession.countDocuments(),
      LearningMaterial.countDocuments()
    ]);

    // Optionally, add more detailed stats here
    res.json({
      students: studentCount,
      bookings: bookingCount,
      feedbacks: feedbackCount,
      sessions: sessionCount,
      materials: materialCount
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch admin metrics', details: err.message });
  }
};

module.exports = getAdminMetrics;
