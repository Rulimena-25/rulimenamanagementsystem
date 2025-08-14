const express = require('express');
const router = express.Router();
const authService = require('../services/authService');

// Initialize default users
router.post('/init', async (req, res) => {
  try {
    await authService.initializeDefaultUsers();
    res.json({ 
      success: true, 
      message: 'Default users initialized',
      default_credentials: {
        admin: { username: 'admin', password: 'admin123' },
        agent: { username: 'agent1', password: 'agent123' }
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const result = await authService.login(username, password);
    res.json(result);
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

// Verify token
router.post('/verify', (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }
    
    const result = authService.verifyToken(token);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user profile
router.get('/profile', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const result = await authService.getUserById(req.user.userId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update password
router.put('/password', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    
    const result = await authService.updatePassword(req.user.userId, currentPassword, newPassword);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Create new user (admin only)
router.post('/users', 
  authService.authenticateToken.bind(authService),
  authService.requireAdmin.bind(authService),
  async (req, res) => {
    try {
      const result = await authService.createUser(req.body);
      res.json(result);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  }
);

// Get all users (admin only)
router.get('/users',
  authService.authenticateToken.bind(authService),
  authService.requireAdmin.bind(authService),
  async (req, res) => {
    try {
      const result = await authService.getAllUsers();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Logout (client-side token removal, but log the activity)
router.post('/logout', authService.authenticateToken.bind(authService), async (req, res) => {
  try {
    // If user is an agent, log logout activity
    if (req.user.agentId) {
      const { Pool } = require('pg');
      const pool = new Pool({
        user: 'rmsuser',
        host: 'localhost',
        database: 'rmsdb',
        password: 'rmspassword',
        port: 5432,
      });
      
      const client = await pool.connect();
      try {
        await client.query(`
          INSERT INTO agent_activities (
            agent_id, activity_type, description, created_at
          ) VALUES ($1, $2, $3, NOW())
        `, [req.user.agentId, 'logout', 'Agent logged out']);
      } finally {
        client.release();
      }
    }
    
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

