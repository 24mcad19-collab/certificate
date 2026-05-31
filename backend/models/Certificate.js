const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      required: [true, 'Please add a certificate ID'],
      unique: true,
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Please add student name'],
      trim: true,
    },
    internshipDomain: {
      type: String,
      required: [true, 'Please add internship domain'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Please add internship start date'],
    },
    endDate: {
      type: Date,
      required: [true, 'Please add internship end date'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Certificate', certificateSchema);
