const express = require('express');
const { userAuth } = require('../middleware/userAuth.js');
// Middleware that checks if user is authenticated (valid JWT token)

// Import controller functions
const { register, login, logout, sendverifyOTP, verifyEmail, isAuthenticated, sendPasswordResetOTP, resetPassword, checkAuthStatus } = require('../controllers/authController.js');

// Create router instance
const authRouter = express.Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/logout', logout);
authRouter.post('/send-verify-otp', userAuth, sendverifyOTP);
authRouter.post('/verify-account', userAuth, verifyEmail);
authRouter.post('/is-auth', userAuth, isAuthenticated);
authRouter.post('/send-reset-otp', sendPasswordResetOTP);
authRouter.post('/reset-password', resetPassword);
authRouter.get('/status', checkAuthStatus);

module.exports = authRouter;
