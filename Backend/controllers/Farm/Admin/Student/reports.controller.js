
const Student = require('../../../../models/Farm/Student/Users.js');
const LabTour = require('../../../../models/Farm/Student/LabTour.js');
const LabTourBooking = require('../../../../models/Farm/Student/LabTourBooking.js');
const LiveSession = require('../../../../models/Farm/Student/LiveSession.js');
const Enrollment = require('../../../../models/Farm/Student/Enrollment.js');


const overview = async (req, res) => {
  try {
    // Execute all count queries in parallel for efficiency
    const [
      totalStudents,
      activeStudents,
      totalTours,
      activeTours, 
      totalSessions,
      upcomingSessions,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      totalEnrollments
    ] = await Promise.all([
      // Student counts
      Student.countDocuments({}),
      Student.countDocuments({ isActive: true }),
      
      // Tour counts
      LabTour.countDocuments({}),
      LabTour.countDocuments({ archived: false }),
      
      // Session counts
      LiveSession.countDocuments({}),
      LiveSession.countDocuments({ startTime: { $gt: new Date() } }),
      
      // Booking counts
      LabTourBooking.countDocuments({}),
      LabTourBooking.countDocuments({ status: 'PENDING' }),
      LabTourBooking.countDocuments({ status: 'CONFIRMED' }),
      
      // Enrollment counts
      Enrollment.countDocuments({ status: 'ENROLLED' })
    ]);

    return res.json({
      success: true,
      data: {
        students: {
          total: totalStudents,
          active: activeStudents
        },
        tours: {
          total: totalTours,
          active: activeTours
        },
        sessions: {
          total: totalSessions,
          upcoming: upcomingSessions
        },
        bookings: {
          total: totalBookings,
          pending: pendingBookings,
          confirmed: confirmedBookings
        },
        enrollments: {
          total: totalEnrollments
        }
      }
    });
  } catch (error) {
    console.error('Error generating overview report:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to generate overview report',
      error: error.message
    });
  }
};


const activity = async (req, res) => {
  try {
    // Get time range from query params with defaults
    const timeSpan = req.query.timeSpan || 'month'; // Options: week, month, quarter, year
    const limit = parseInt(req.query.limit) || 12; // Default to 12 data points
    
    // Calculate date range based on timeSpan
    const now = new Date();
    let startDate = new Date();
    let groupByFormat;
    
    switch(timeSpan) {
      case 'week':
        startDate.setDate(now.getDate() - 7 * limit); // Last X weeks
        groupByFormat = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - limit); // Last X months
        groupByFormat = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
        break;
      case 'quarter':
        startDate.setMonth(now.getMonth() - 3 * limit); // Last X quarters
        groupByFormat = { 
          $concat: [
            { $toString: { $year: '$createdAt' } },
            '-Q',
            { $toString: { $ceil: { $divide: [{ $month: '$createdAt' }, 3] } } }
          ]
        };
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - limit); // Last X years
        groupByFormat = { $dateToString: { format: '%Y', date: '$createdAt' } };
        break;
      default:
        startDate.setMonth(now.getMonth() - limit);
        groupByFormat = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
    }
    
    // Run aggregation pipelines in parallel
    const [bookingsActivity, enrollmentsActivity] = await Promise.all([
      // Aggregate bookings by time period
      LabTourBooking.aggregate([
        { 
          $match: { 
            createdAt: { $gte: startDate } 
          } 
        },
        {
          $group: {
            _id: groupByFormat,
            count: { $sum: 1 },
            confirmed: { 
              $sum: { 
                $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] 
              } 
            },
            cancelled: { 
              $sum: { 
                $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] 
              } 
            }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      
      // Aggregate enrollments by time period
      Enrollment.aggregate([
        { 
          $match: { 
            createdAt: { $gte: startDate } 
          } 
        },
        {
          $group: {
            _id: groupByFormat,
            count: { $sum: 1 },
            enrolled: { 
              $sum: { 
                $cond: [{ $eq: ['$status', 'ENROLLED'] }, 1, 0] 
              } 
            },
            dropped: { 
              $sum: { 
                $cond: [{ $eq: ['$status', 'DROPPED'] }, 1, 0] 
              } 
            }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    return res.json({
      success: true,
      data: {
        timeSpan,
        bookings: bookingsActivity,
        enrollments: enrollmentsActivity
      }
    });
  } catch (error) {
    console.error('Error generating activity report:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to generate activity report',
      error: error.message
    });
  }
};

module.exports = {
  overview,
  activity
};
