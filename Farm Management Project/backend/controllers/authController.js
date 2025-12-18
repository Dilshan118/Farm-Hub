const bcrypt = require('bcryptjs');              // For hashing and comparing passwords
const jwt = require('jsonwebtoken');             // For generating authentication tokens
const Student = require('../models/Student/Users.js'); // Student model (MongoDB with Mongoose)
const transporter = require('../nodemailer.js'); // Nodemailer transporter for sending emails

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
if (!process.env.JWT_SECRET) {
  console.warn('[auth] JWT_SECRET not set; using fallback dev secret.');
}

const canonicalRole = (role) => {
  const value = typeof role === 'string' ? role.trim().toLowerCase() : '';
  if (value === 'driver-admin') return 'driver-admin';
  if (value === 'driver') return 'driver';
  if (value === 'student-admin' || value === 'admin') return 'student-admin';
  return 'student';
};

const mapStudentToClient = (studentDoc) => ({
  id: studentDoc._id,
  email: studentDoc.email,
  firstName: studentDoc.first_name,
  lastName: studentDoc.last_name,
  role: canonicalRole(studentDoc.role),
  isVerified: studentDoc.isAccountVerified,
});

const registrationMessageByRole = {
  student: 'Student registration successful',
  'student-admin': 'Student admin registration successful',
  'driver-admin': 'Driver admin registration successful',
  'driver': 'Driver registration successful',
};

// REGISTER 
const register = async (req, res) => {
  const {
    first_name,
    last_name,
    email,
    password,
    contact,
    course,
    role: requestedRole,
    // Driver-specific fields
    licenseNumber,
    vehicleType,
    vehicleNumber,
    vehicleMaxCapacityKg,
  } = req.body;

  const role = canonicalRole(requestedRole);

  if (!first_name?.trim() || !last_name?.trim() || !email?.trim() || !password) {
    return res.json({ success: false, message: 'Missing required details' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedFirstName = String(first_name).trim();
  const normalizedLastName = String(last_name).trim();
  const normalizedContact = contact !== undefined && contact !== null ? String(contact).trim() : '';
  const normalizedCourse = course !== undefined && course !== null ? String(course).trim() : '';

  const contactRequired = role !== 'student-admin';
  const courseRequired = role === 'student';

  if (contactRequired && !normalizedContact) {
    return res.json({ success: false, message: 'Please provide a contact number' });
  }

  if (courseRequired && !normalizedCourse) {
    return res.json({ success: false, message: 'Please select a course' });
  }

  // Driver-specific validation
  if (role === 'driver') {
    if (!licenseNumber?.trim()) {
      return res.json({ success: false, message: 'License number is required for drivers' });
    }
  }

  try {
    // Handle driver registration separately
    if (role === 'driver') {
      const Driver = require('../models/driver.model.js');
      
      // Check if driver already exists by email or license
      const existingDriverByEmail = await Student.findOne({ email: normalizedEmail });
      if (existingDriverByEmail) {
        return res.json({ success: false, message: 'Account already exists with this email' });
      }
      
      const existingDriverByLicense = await Driver.findOne({ licenseNumber: licenseNumber.trim() });
      if (existingDriverByLicense) {
        return res.json({ success: false, message: 'Driver with this license already exists' });
      }

      // Generate driver code
      const lastDriver = await Driver.findOne({}, {}, { sort: { createdAt: -1 } });
      const lastNum = lastDriver?.driverCode ? parseInt(lastDriver.driverCode.replace(/\D/g, '')) || 0 : 0;
      const driverCode = `DR${(lastNum + 1).toString().padStart(3, '0')}`;

      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);

      // Prepare vehicle data
      const vehicles = [];
      if (vehicleNumber?.trim()) {
        const capacity = vehicleMaxCapacityKg ? Number(vehicleMaxCapacityKg) : null;
        if (capacity && (!Number.isFinite(capacity) || capacity <= 0)) {
          return res.json({ success: false, message: "Vehicle capacity must be a positive number" });
        }
        vehicles.push({
          type: vehicleType?.trim() || "",
          number: vehicleNumber.trim(),
          maxCapacityKg: capacity,
          isPrimary: true
        });
      }

      // Create driver record
      const driver = new Driver({
        driverCode,
        name: `${normalizedFirstName} ${normalizedLastName}`,
        phone: normalizedContact,
        licenseNumber: licenseNumber.trim(),
        vehicleType: vehicleType?.trim() || "",
        vehicleNumber: vehicleNumber?.trim() || "",
        vehicles,
        passwordHash,
        status: "ACTIVE"
      });

      await driver.save();

      // Also create a user record for authentication consistency
      const hashedPassword = await bcrypt.hash(password, 10);
      const studentData = {
        first_name: normalizedFirstName,
        last_name: normalizedLastName,
        email: normalizedEmail,
        password: hashedPassword,
        role,
        contact: normalizedContact,
        course: 'Driver Operations',
        isAccountVerified: true,
        driverCode: driverCode, // Link to driver record
      };

      const student = new Student(studentData);
      await student.save();

      const clientUser = mapStudentToClient(student);
      const token = jwt.sign({ id: clientUser.id, role: clientUser.role, driverCode }, JWT_SECRET, { expiresIn: '7d' });

      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'none',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      // Send welcome email
      try {
        const subject = 'Welcome to the Driver Portal';
        const messageBody = `Welcome to FarmHub Driver Portal!\n\nYour driver account has been created:\n- Email: ${normalizedEmail}\n- Driver Code: ${driverCode}\n\nYou can now sign in and start receiving delivery assignments.`;

        const mailOptions = {
          from: process.env.SENDER_EMAIL || 'noreply@farmerhub.com',
          to: normalizedEmail,
          subject,
          text: messageBody,
        };
        await transporter.sendMail(mailOptions);
        console.log(`Welcome email sent to ${normalizedEmail}`);
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError);
      }

      return res.json({
        success: true,
        message: registrationMessageByRole[role] || 'Registration successful',
        userId: clientUser.id,
        role: clientUser.role,
        user: { ...clientUser, driverCode },
        driverCode,
      });
    }

    // Handle non-driver registration (existing logic)
    const existingStudent = await Student.findOne({ email: normalizedEmail });
    if (existingStudent) {
      return res.json({ success: false, message: 'Account already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const studentData = {
      first_name: normalizedFirstName,
      last_name: normalizedLastName,
      email: normalizedEmail,
      password: hashedPassword,
      role,
    };

    if (normalizedContact) {
      studentData.contact = normalizedContact;
    }

    if (role === 'student') {
      studentData.course = normalizedCourse;
    } else if (role === 'driver-admin') {
      studentData.course = normalizedCourse || 'Driver Operations';
    } else if (role === 'student-admin') {
      studentData.course = normalizedCourse || 'Student Administration';
    }

    const student = new Student(studentData);

    if (role !== 'student') {
      student.isAccountVerified = true;
    }

    await student.save();

    const clientUser = mapStudentToClient(student);
    const token = jwt.sign({ id: clientUser.id, role: clientUser.role }, JWT_SECRET, { expiresIn: '7d' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    try {
      let subject;
      let messageBody;
      if (clientUser.role === 'driver-admin') {
        subject = 'Welcome to the Driver Administration Portal';
        messageBody = `Welcome aboard! Your driver administration account has been created for ${normalizedEmail}.`;
      } else if (clientUser.role === 'student-admin') {
        subject = 'Welcome to the Student Administration Portal';
        messageBody = `Welcome! Your student administration account has been created for ${normalizedEmail}.`;
      } else {
        subject = 'Welcome to the Student Management System';
        messageBody = `Welcome to the Student Management System! We're glad to have you here.\nYou can now sign in and start using our services.\nYour account has been created with email: ${normalizedEmail}`;
      }

      const mailOptions = {
        from: process.env.SENDER_EMAIL || 'noreply@farmerhub.com',
        to: normalizedEmail,
        subject,
        text: messageBody,
      };
      await transporter.sendMail(mailOptions);
      console.log(`Welcome email sent to ${normalizedEmail}`);
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError);
    }

    return res.json({
      success: true,
      message: registrationMessageByRole[clientUser.role] || 'Registration successful',
      userId: clientUser.id,
      role: clientUser.role,
      user: clientUser,
    });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// LOGIN 
const login = async (req, res) => {
  const { email, password, driverCode } = req.body;

  // Support both email/password and driverCode/password login
  const loginField = driverCode || email;
  
  if (!loginField?.trim() || !password) {
    return res.json({ success: false, message: 'Login credentials are required' });
  }

  try {
    let student;
    
    if (driverCode) {
      // Driver login using driverCode
      student = await Student.findOne({ driverCode: driverCode.trim().toUpperCase() });
    } else {
      // Regular email login
      const normalizedEmail = String(email).trim().toLowerCase();
      student = await Student.findOne({ email: normalizedEmail });
    }

    if (!student) {
      return res.json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, student.password);
    if (!isMatch) {
      return res.json({ success: false, message: 'Invalid credentials' });
    }

    const clientUser = mapStudentToClient(student);
    const tokenPayload = { id: clientUser.id, role: clientUser.role };
    
    // Include driverCode in token for drivers
    if (student.driverCode) {
      tokenPayload.driverCode = student.driverCode;
    }
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '7d' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    Student.updateOne({ _id: clientUser.id }, { $set: { role: clientUser.role, lastLogin: new Date() } }).catch(() => {});

    const responseUser = { ...clientUser };
    if (student.driverCode) {
      responseUser.driverCode = student.driverCode;
    }

    return res.json({
      success: true,
      message: 'Login successful',
      token,
      userId: clientUser.id,
      user: responseUser,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// LOGOUT 
const logout = async (req, res) => {
  try {
    // Clear token cookie
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // In production, require HTTPS
      sameSite: 'none', // Allow cross-site cookie for API testing
      path: '/' // Ensure cookie is cleared for all paths
    });

    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// SEND VERIFY OTP
const sendverifyOTP = async (req, res) => {
  try {
    // Find student by ID from JWT
    const student = await Student.findById(req.user.id);

    if (!student) {
      return res.json({ success: false, message: 'Student not found' });
    }

    // Check if already verified
    if (student.isAccountVerified) {
      return res.json({ success: false, message: 'Student already verified' });
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    student.verifyOTP = otp;
    student.verifyOTPExpireAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours expiry

    await student.save();

    // Send OTP email
    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: student.email,
      subject: 'Verify your account',
      text: `Your OTP is ${otp}. It will expire in 24 hours.`,
    };

    await transporter.sendMail(mailOption);

    return res.json({ success: true, message: 'OTP sent successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// VERIFY EMAIL
const verifyEmail = async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    return res.json({ success: false, message: 'Missing otp' });
  }
  try {
    // Find student by ID
    const student = await Student.findById(req.user.id);

    if (!student) {
      return res.json({ success: false, message: 'Student does not exist' });
    }

    // Validate OTP
    if (student.verifyOTP === '' || student.verifyOTP !== otp) {
      return res.json({ success: false, message: 'Invalid OTP' });
    }

    // Check expiry
    if (student.verifyOTPExpireAt < Date.now()) {
      return res.json({ success: false, message: 'OTP expired' });
    }

    // Mark account as verified
    student.isAccountVerified = true;
    student.verifyOTP = '';
    student.verifyOTPExpireAt = 0;

    await student.save();

    return res.json({ success: true, message: 'Student verified successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// CHECK AUTH
const isAuthenticated = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const student = await Student.findById(req.user.id);
    if (!student) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    const clientUser = mapStudentToClient(student);
    Student.updateOne({ _id: clientUser.id }, { $set: { role: clientUser.role, lastLogin: student.lastLogin || new Date() } }).catch(() => {});

    return res.json({ success: true, user: clientUser });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// SEND PASSWORD RESET OTP
const sendPasswordResetOTP = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.json({ success: false, message: 'Email is required' });
  }

  try {
    // Find student by email
    const student = await Student.findOne({ email });

    if (!student) {
      return res.json({ success: false, message: 'Student does not exist' });
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    student.resetOTP = otp;
    student.resetOTPExpireAt = Date.now() + 10 * 60 * 1000; // 10 minutes expiry

    await student.save();

    // Send reset OTP email
    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: student.email,
      subject: 'Password reset OTP',
      text: `Your OTP for resetting the password is ${otp}. It will expire in 10 minutes.`,
    };

    await transporter.sendMail(mailOption);

    return res.json({ success: true, message: 'Password reset OTP sent successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// RESET PASSWORD
const resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;

  // Check if fields are missing
  if (!email || !otp || !newPassword) {
    return res.json({ success: false, message: 'Missing details' });
  }

  try {
    // Find student by email
    const student = await Student.findOne({ email });

    if (!student) {
      return res.json({ success: false, message: 'Student does not exist' });
    }

    // Validate OTP
    if (student.resetOTP === '' || student.resetOTP !== otp) {
      return res.json({ success: false, message: 'Invalid OTP' });
    }

    // Check OTP expiry
    if (student.resetOTPExpireAt < Date.now()) {
      return res.json({ success: false, message: 'OTP expired' });
    }

    // Hash new password and save
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    student.password = hashedPassword;
    student.resetOTP = '';
    student.resetOTPExpireAt = 0;

    await student.save();

    return res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

// Check Authentication Status
const checkAuthStatus = async (req, res) => {
  try {
    // Extract token from cookies
    const { token } = req.cookies;
    
    // Also check for Authorization header (Bearer token)
    const authHeader = req.headers.authorization;
    let tokenFromHeader;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      tokenFromHeader = authHeader.substring(7);
    }
    
    // Initialize response
    const response = {
      success: true,
      cookieToken: { valid: false, userId: null },
      headerToken: { valid: false, userId: null }
    };
    
    // Verify cookie token if present
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        response.cookieToken = {
          valid: true,
          userId: decoded.id,
          role: canonicalRole(decoded.role),
        };
      } catch (err) {
        // Invalid token in cookie
      }
    }
    
    // Verify header token if present
    if (tokenFromHeader) {
      try {
        const decoded = jwt.verify(tokenFromHeader, JWT_SECRET);
        response.headerToken = {
          valid: true,
          userId: decoded.id,
          role: canonicalRole(decoded.role),
        };
      } catch (err) {
        // Invalid token in header
      }
    }
    
    // Return authentication status
    return res.json(response);
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: 'Error checking authentication status',
      error: error.message
    });
  }
};

// EXPORT CONTROLLER 
module.exports = {
  register,
  login,
  logout,
  sendverifyOTP,
  verifyEmail,
  isAuthenticated,
  sendPasswordResetOTP,
  resetPassword,
  checkAuthStatus,
};
