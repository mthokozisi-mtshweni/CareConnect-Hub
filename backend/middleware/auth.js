const jwt = require('jsonwebtoken');

// Verify JWT token
const authenticate = (req, res, next) => {
  const authHeader = req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'No token provided, authorization denied'
    });
  }

  try {
    const token = authHeader.replace('Bearer ', '');

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    console.log('Decoded JWT:', decoded);

    // This matches the token generated in routes/auth.js
    req.user = {
      user_id: decoded.id,
      username: decoded.username,
      role: decoded.role,
      role_id: decoded.roleId
    };

    // Compatibility with older code
    req.userId = decoded.id;
    req.userRole = decoded.role;
    req.userRoleId = decoded.roleId;

    next();
  } catch (error) {
    console.error('JWT Error:', error.message);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Token expired'
      });
    }

    return res.status(401).json({
      message: 'Invalid token'
    });
  }
};

// Compatibility aliases
const verifyToken = authenticate;

const authorize = (...roles) => {
  return (req, res, next) => {

    if (!req.user) {
      return res.status(401).json({
        message: 'Unauthorized'
      });
    }

    if (roles.length > 0 && !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied - requires one of: ${roles.join(', ')}`
      });
    }

    next();
  };
};

const authorizeRoles = authorize;

module.exports = {
  authenticate,
  verifyToken,
  authorize,
  authorizeRoles
};