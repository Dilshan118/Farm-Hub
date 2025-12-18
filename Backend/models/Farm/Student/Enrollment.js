const mongoose = require('mongoose');

const EnrollmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, refPath: 'courseModel', required: true, index: true },
    courseModel: { type: String, default: 'Course' },
    status: { type: String, enum: ['ENROLLED', 'DROPPED', 'WAITLIST'], default: 'ENROLLED', index: true },
  },
  { timestamps: true }
);

// prevent duplicate enrollments
EnrollmentSchema.index({ student: 1, course: 1 }, { unique: true });

module.exports = mongoose.models.Enrollment || mongoose.model('Enrollment', EnrollmentSchema);
