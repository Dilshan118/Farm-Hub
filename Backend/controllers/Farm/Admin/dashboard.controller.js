const Student = require('../../../models/Farm/Student/Users');
const LabTourBooking = require('../../../models/Farm/Student/LabTourBooking');
const Feedback = require('../../../models/Farm/Student/Feedback');
const LiveSession = require('../../../models/Farm/Student/LiveSession');
const LearningMaterial = require('../../../models/Farm/Student/LearningMaterial');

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
