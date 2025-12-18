
const Feedback = require('../../../../models/Farm/Student/Feedback');
const Student = require('../../../../models/Farm/Student/Users');
const mongoose = require('mongoose');

// Simple validation function to replace the removed validation.js utility
const validateObjectId = (id) => {
    if (!id) return false;
    return mongoose.Types.ObjectId.isValid(id);
};

const getAllFeedback = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            sortOrder = 'desc',
            type,
            minRating,
            maxRating,
            hidden,
            search
        } = req.query;

        // Build filter query
        const filter = {};

        if (type) {
            filter.type = type;
        }

        if (hidden !== undefined) {
            filter.hidden = hidden === 'true';
        }

        // Rating range filter
        if (minRating || maxRating) {
            filter.rating = {};
            if (minRating) filter.rating.$gte = parseInt(minRating);
            if (maxRating) filter.rating.$lte = parseInt(maxRating);
        }

        // Search in comments
        if (search) {
            filter.$or = [
                { comment: { $regex: search, $options: 'i' } },
                { target: { $regex: search, $options: 'i' } }
            ];
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Sort configuration
        const sort = {};
        sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

        // Execute query with pagination
        const feedback = await Feedback.find(filter)
            .populate('student', 'first_name last_name email course')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        // Get total count for pagination
        const total = await Feedback.countDocuments(filter);

        return res.status(200).json({
            success: true,
            count: feedback.length,
            total,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit))
            },
            data: feedback
        });
    } catch (error) {
        console.error('Error getting feedback:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getFeedbackById = async (req, res) => {

    try {
        const { id } = req.params;

        if (!validateObjectId(id)) {
            return res.status(400).json({ message: 'Invalid feedback ID' });
        }

        const feedback = await Feedback.findById(id)
            .populate('student', 'fullName email department year');

        if (!feedback) {
            return res.status(404).json({ message: 'Feedback not found' });
        }

        return res.status(200).json({
            success: true,
            data: feedback
        });
    } catch (error) {
        console.error('Error getting feedback:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};


const getFeedbackByStudent = async (req, res) => {
    try {
        const { studentId } = req.params;
        const { page = 1, limit = 10 } = req.query;

        if (!validateObjectId(studentId)) {
            return res.status(400).json({ message: 'Invalid student ID' });
        }

        // Check if student exists
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Execute query with pagination
        const feedback = await Feedback.find({ student: studentId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        // Get total count for pagination
        const total = await Feedback.countDocuments({ student: studentId });

        return res.status(200).json({
            success: true,
            count: feedback.length,
            total,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit))
            },
            student: {
                id: student._id,
                fullName: student.fullName,
                email: student.email
            },
            data: feedback
        });
    } catch (error) {
        console.error('Error getting student feedback:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const toggleVisibility = async (req, res) => {

    try {
        const { id } = req.params;

        if (!validateObjectId(id)) {
            return res.status(400).json({ message: 'Invalid feedback ID' });
        }

        const feedback = await Feedback.findById(id);

        if (!feedback) {
            return res.status(404).json({ message: 'Feedback not found' });
        }

        // Toggle hidden status
        feedback.hidden = !feedback.hidden;
        await feedback.save();

        return res.status(200).json({
            success: true,
            message: `Feedback ${feedback.hidden ? 'hidden' : 'visible'} successfully`,
            data: feedback
        });
    } catch (error) {
        console.error('Error toggling feedback visibility:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const deleteFeedback = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateObjectId(id)) {
            return res.status(400).json({ message: 'Invalid feedback ID' });
        }

        const feedback = await Feedback.findById(id);

        if (!feedback) {
            return res.status(404).json({ message: 'Feedback not found' });
        }

        await feedback.deleteOne();

        return res.status(200).json({
            success: true,
            message: 'Feedback deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting feedback:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const getFeedbackStats = async (req, res) => {

    try {
        // Get total counts
        const total = await Feedback.countDocuments();
        const hidden = await Feedback.countDocuments({ hidden: true });
        const visible = await Feedback.countDocuments({ hidden: false });

        // Get counts by type
        const typeStats = await Feedback.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    avgRating: { $avg: '$rating' }
                }
            },
            {
                $project: {
                    type: '$_id',
                    count: 1,
                    avgRating: { $round: ['$avgRating', 1] },
                    _id: 0
                }
            }
        ]);

        // Get rating distribution
        const ratingDistribution = await Feedback.aggregate([
            {
                $group: {
                    _id: '$rating',
                    count: { $sum: 1 }
                }
            },
            {
                $project: {
                    rating: '$_id',
                    count: 1,
                    _id: 0
                }
            },
            { $sort: { rating: 1 } }
        ]);

        // Get recent trends (last 30 days vs previous 30 days)
        const now = new Date();
        const thirtyDaysAgo = new Date(now);
        thirtyDaysAgo.setDate(now.getDate() - 30);
        
        const sixtyDaysAgo = new Date(now);
        sixtyDaysAgo.setDate(now.getDate() - 60);

        const recentFeedback = await Feedback.countDocuments({
            createdAt: { $gte: thirtyDaysAgo }
        });

        const previousPeriodFeedback = await Feedback.countDocuments({
            createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo }
        });

        const recentAvgRating = await Feedback.aggregate([
            {
                $match: { createdAt: { $gte: thirtyDaysAgo } }
            },
            {
                $group: {
                    _id: null,
                    avgRating: { $avg: '$rating' }
                }
            },
            {
                $project: {
                    avgRating: { $round: ['$avgRating', 1] },
                    _id: 0
                }
            }
        ]);

        return res.status(200).json({
            success: true,
            data: {
                total,
                hidden,
                visible,
                typeStats,
                ratingDistribution,
                trends: {
                    recent: {
                        count: recentFeedback,
                        avgRating: recentAvgRating.length > 0 ? recentAvgRating[0].avgRating : 0
                    },
                    previousPeriod: {
                        count: previousPeriodFeedback
                    },
                    percentChange: previousPeriodFeedback === 0 
                        ? null 
                        : ((recentFeedback - previousPeriodFeedback) / previousPeriodFeedback) * 100
                }
            }
        });
    } catch (error) {
        console.error('Error getting feedback stats:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    getAllFeedback,
    getFeedbackById,
    getFeedbackByStudent,
    toggleVisibility,
    deleteFeedback,
    getFeedbackStats
};
