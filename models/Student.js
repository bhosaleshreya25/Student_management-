const mongoose = require('mongoose');
const studentSchema = new mongoose.Schema({
  name: {type: String, required: true, trim: true},
  prn: {type: String, required: true, unique: true, match: [/^\d{12}$/, 'PRN must contain 12 digits']},
  email: {type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address']},
  course: {type: String, required: true, trim: true},
  year: {type: Number, required: true, enum: [1,2,3,4]},
  division: {type: String, required: true, uppercase: true, trim: true},
  cgpa: {type: Number, required: true, min: [0,'CGPA cannot be below 0'], max: [10,'CGPA cannot exceed 10']}
}, {timestamps: true, versionKey: false});
module.exports = mongoose.model('Student', studentSchema);
