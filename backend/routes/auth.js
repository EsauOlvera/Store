import express from 'express';
import { body, validationResult } from 'express-validator';
import { 
  getDb, hashPassword, comparePassword, 
  createUser, getUserByEmail, getSystemStats,
  validateAccessToken, incrementTokenUsage, createAccessToken, getAllTokens,
  updateUserStatus, getAllUsers, logAudit, createAccessToken as dbCreateAccessToken,
  revokeAccessToken as dbRevokeAccessToken
} from '../database.js';
import { generateToken, authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Validation middleware
const validateRegistration = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('name').optional().trim().isLength({ max: 100 })
];

const validateLogin = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

// Register new user
router.post('/register', validateRegistration, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password, name, access_token } = req.body;
    const db = getDb();

    // Check if user already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Get system initialization status
    const systemStats = getSystemStats();
    const isFirstUser = !systemStats.isInitialized;

    // If not first user, validate access token
    if (!isFirstUser) {
      if (!access_token) {
        return res.status(403).json({ 
          error: 'Access token required',
          message: 'Please provide a valid invitation token to register'
        });
      }

      const tokenValidation = validateAccessToken(access_token);
      if (!tokenValidation.valid) {
        return res.status(403).json({ error: tokenValidation.error });
      }
    }

    // Hash password and create user
    const hashedPassword = await hashPassword(password);
    const role = isFirstUser ? 'superadmin' : 'user';
    
    const user = createUser({
      email,
      password: hashedPassword,
      name: name || email.split('@')[0],
      role
    });

    // If not first user, increment token usage
    if (!isFirstUser && access_token) {
      incrementTokenUsage(access_token);
    }

    const userData = { 
      id: user.id, 
      email: user.email, 
      name: user.name,
      role: user.role 
    };
    const token = generateToken(userData);

    // Log registration
    logAudit({
      user_id: user.id,
      action: 'USER_REGISTERED',
      details: JSON.stringify({ 
        email, 
        role, 
        is_first_user: isFirstUser 
      }),
      ip_address: req.ip || 'unknown'
    });

    res.status(201).json({
      message: isFirstUser 
        ? 'Welcome! You have been registered as the Superadmin.' 
        : 'Registration successful',
      user: userData,
      token,
      isSuperadmin: isFirstUser
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login user
router.post('/login', validateLogin, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password } = req.body;
    const db = getDb();

    // Find user
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check if account is blocked
    if (user.status === 'blocked') {
      return res.status(403).json({ 
        error: 'Account blocked',
        message: 'Your account has been blocked. Please contact the superadmin.'
      });
    }

    // Verify password
    const validPassword = await comparePassword(password, user.password);
    if (!validPassword) {
      // Log failed login attempt
      logAudit({
        user_id: user.id,
        action: 'LOGIN_FAILED',
        details: 'Invalid password',
        ip_address: req.ip || 'unknown'
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userData = { 
      id: user.id, 
      email: user.email, 
      name: user.name,
      role: user.role 
    };
    const token = generateToken(userData);

    // Log successful login
    logAudit({
      user_id: user.id,
      action: 'LOGIN_SUCCESS',
      details: null,
      ip_address: req.ip || 'unknown'
    });

    res.json({
      message: 'Login successful',
      user: userData,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user profile
router.get('/me', authenticateToken, (req, res) => {
  try {
    const user = getUserByEmail(req.user.email);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      created_at: user.created_at
    }});
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// Create access token (superadmin only)
router.post('/tokens', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    const { type = 'single_use', max_usage = 1, expires_hours = 72 } = req.body;

    const token = dbCreateAccessToken({
      type,
      max_usage: type === 'single_use' ? 1 : max_usage,
      expires_in_hours: expires_hours,
      created_by: req.user.id
    });

    // Log token creation
    logAudit({
      user_id: req.user.id,
      action: 'TOKEN_CREATED',
      details: JSON.stringify({ token_type: type, token_id: token.id }),
      ip_address: req.ip || 'unknown'
    });

    res.status(201).json({
      message: 'Access token created successfully',
      token: token.token,
      type: token.type,
      max_usage: token.max_usage,
      expires_at: token.expires_at
    });
  } catch (error) {
    console.error('Token creation error:', error);
    res.status(500).json({ error: 'Failed to create token' });
  }
});

// Get all access tokens (superadmin only)
router.get('/tokens', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    const tokens = getAllTokens();
    
    res.json({ 
      tokens: tokens.map(t => ({
        id: t.id,
        token: t.token.substring(0, 10) + '...' + t.token.slice(-4),
        full_token: t.token,
        type: t.type,
        max_usage: t.max_usage,
        usage_count: t.usage_count,
        expires_at: t.expires_at,
        is_active: t.is_active,
        created_by: t.created_by_email,
        created_at: t.created_at
      }))
    });
  } catch (error) {
    console.error('Get tokens error:', error);
    res.status(500).json({ error: 'Failed to get tokens' });
  }
});

// Revoke access token (superadmin only)
router.delete('/tokens/:id', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    dbRevokeAccessToken(req.params.id);

    logAudit({
      user_id: req.user.id,
      action: 'TOKEN_REVOKED',
      details: JSON.stringify({ token_id: req.params.id }),
      ip_address: req.ip || 'unknown'
    });

    res.json({ message: 'Token revoked successfully' });
  } catch (error) {
    console.error('Revoke token error:', error);
    res.status(500).json({ error: 'Failed to revoke token' });
  }
});

// Get all users (superadmin only)
router.get('/users', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    const users = getAllUsers();
    res.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// Update user status (superadmin only)
router.patch('/users/:id/status', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    const { status } = req.body;
    if (!['active', 'blocked'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Prevent blocking yourself
    if (req.params.id == req.user.id) {
      return res.status(400).json({ error: 'Cannot modify your own status' });
    }

    updateUserStatus(req.params.id, status);

    logAudit({
      user_id: req.user.id,
      action: 'USER_STATUS_CHANGED',
      details: JSON.stringify({ target_user: req.params.id, new_status: status }),
      ip_address: req.ip || 'unknown'
    });

    res.json({ message: `User ${status === 'blocked' ? 'blocked' : 'unblocked'} successfully` });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

// Get system stats (superadmin only)
router.get('/stats', authenticateToken, (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Superadmin access required' });
    }

    const stats = getSystemStats();
    res.json({ stats });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

export default router;
