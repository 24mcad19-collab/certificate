const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Certificate = require('./models/Certificate');

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/certificate_verification');
    console.log('MongoDB connected for seeding...');

    // Clear existing users and certificates (optional, but good for clean demo seed)
    await User.deleteMany({});
    await Certificate.deleteMany({});
    console.log('Database cleared.');

    // Create Admin User
    const adminPassword = 'password123';
    const admin = await User.create({
      name: 'System Registrar',
      email: 'admin@certifysafe.com',
      password: adminPassword,
      role: 'admin',
    });
    console.log(`Admin user created successfully:`);
    console.log(`- Email: ${admin.email}`);
    console.log(`- Password: ${adminPassword}`);

    // Create Student User
    const studentPassword = 'password123';
    const student = await User.create({
      name: 'Jane Doe',
      email: 'jane@student.com',
      password: studentPassword,
      role: 'student',
    });
    console.log(`Student user created successfully:`);
    console.log(`- Email: ${student.email}`);
    console.log(`- Password: ${studentPassword}`);

    // Create a Sample Certificate
    const cert = await Certificate.create({
      certificateId: 'CERT-2026-X98B',
      studentName: 'Jane Doe',
      internshipDomain: 'Full Stack Development',
      startDate: new Date('2026-01-15'),
      endDate: new Date('2026-04-15'),
      uploadedBy: admin._id
    });
    console.log(`Sample certificate created successfully:`);
    console.log(`- ID: ${cert.certificateId}`);
    console.log(`- Candidate Name: ${cert.studentName}`);
    console.log(`- Internship Domain: ${cert.internshipDomain}`);

    console.log('Database seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

seedData();
