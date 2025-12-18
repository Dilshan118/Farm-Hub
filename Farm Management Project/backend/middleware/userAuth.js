const jwt = require("jsonwebtoken");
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

// USER AUTH MIDDLEWARE
const userAuth = async (req, res, next) => {
    // Extract token from cookies
    const { token } = req.cookies;
    
    // Also check for Authorization header (Bearer token)
    const authHeader = req.headers.authorization;
    let tokenFromHeader;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        tokenFromHeader = authHeader.substring(7);
    }
    
    // Use either cookie token or header token
    const tokenToUse = token || tokenFromHeader;

    // If no token, block access
    if (!tokenToUse) {
        return res.status(401).json({ success: false, message: "Unauthorized, Login Again" });
    }

    try {
        // Verify token with secret key
        const tokenDecode = jwt.verify(tokenToUse, JWT_SECRET);

        // If token contains a valid user id, attach it to request object
        if (tokenDecode.id) {
            req.user = { id: tokenDecode.id, role: canonicalRole(tokenDecode.role) };
        } else {
            return res.status(401).json({ success: false, message: "Unauthorized, Login Again" });
        }

        // Move to the next middleware / controller
        next();

    } catch (error) {
        // If verification fails, return error with status code
        return res.status(401).json({ success: false, message: error.message });
    }
};

// ADMIN AUTH MIDDLEWARE
const isAdmin = async (req, res, next) => {
    // Check if user is authenticated and has admin role
    if (!req.user) {
        return res.status(401).json({ success: false, message: "Authentication required" });
    }

    if (req.user.role !== 'student-admin') {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    next();
};

// EXPORT
module.exports = { userAuth, isAdmin };
