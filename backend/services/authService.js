const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const pool = new Pool({
  user: 'rmsuser',
  host: 'localhost',
  database: 'rmsdb',
  password: 'rmspassword',
  port: 5432,
});

const JWT_SECRET = process.env.JWT_SECRET || 'rms-io-secret-key-2025';

class AuthService {
  
  // Initialize default users
  async initializeDefaultUsers() {
    const client = await pool.connect();
    
    try {
      // Create users table if not exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(50) UNIQUE NOT NULL,
          email VARCHAR(100) UNIQUE NOT NULL,
          password_hash VARCHAR(255) NOT NULL,
          role VARCHAR(20) NOT NULL DEFAULT 'agent',
          agent_id INTEGER REFERENCES agents(id),
          is_active BOOLEAN DEFAULT true,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      
      // Check if admin user exists
      const adminCheck = await client.query(
        'SELECT id FROM users WHERE username = $1',
        ['admin']
      );
      
      if (adminCheck.rows.length === 0) {
        // Create default admin user
        const adminPasswordHash = await bcrypt.hash('admin123', 10);
        await client.query(`
          INSERT INTO users (username, email, password_hash, role, is_active)
          VALUES ($1, $2, $3, $4, $5)
        `, ['admin', 'admin@rms.io', adminPasswordHash, 'admin', true]);
      }
      
      // Create agent users for existing agents
      const agents = await client.query('SELECT * FROM agents');
      
      for (const agent of agents.rows) {
        const userCheck = await client.query(
          'SELECT id FROM users WHERE agent_id = $1',
          [agent.id]
        );
        
        if (userCheck.rows.length === 0) {
          const agentPasswordHash = await bcrypt.hash('agent123', 10);
          const username = `agent${agent.id}`;
          const email = agent.email || `agent${agent.id}@rms.io`;
          
          await client.query(`
            INSERT INTO users (username, email, password_hash, role, agent_id, is_active)
            VALUES ($1, $2, $3, $4, $5, $6)
          `, [username, email, agentPasswordHash, 'agent', agent.id, true]);
        }
      }
      
    } finally {
      client.release();
    }
  }
  
  // Login user
  async login(username, password) {
    const client = await pool.connect();
    
    try {
      const result = await client.query(`
        SELECT u.*, a.name as agent_name, a.status as agent_status
        FROM users u
        LEFT JOIN agents a ON u.agent_id = a.id
        WHERE u.username = $1 AND u.is_active = true
      `, [username]);
      
      if (result.rows.length === 0) {
        throw new Error('Invalid username or password');
      }
      
      const user = result.rows[0];
      
      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      
      if (!isValidPassword) {
        throw new Error('Invalid username or password');
      }
      
      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          username: user.username,
          role: user.role,
          agentId: user.agent_id
        },
        JWT_SECRET,
        { expiresIn: '24h' }
      );
      
      // Log login activity
      if (user.agent_id) {
        await client.query(`
          INSERT INTO agent_activities (
            agent_id, activity_type, description, created_at
          ) VALUES ($1, $2, $3, NOW())
        `, [user.agent_id, 'login', 'Agent logged in']);
      }
      
      return {
        success: true,
        token: token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          agent_id: user.agent_id,
          agent_name: user.agent_name,
          agent_status: user.agent_status
        }
      };
      
    } finally {
      client.release();
    }
  }
  
  // Verify JWT token
  verifyToken(token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      return { success: true, user: decoded };
    } catch (error) {
      return { success: false, error: 'Invalid token' };
    }
  }
  
  // Create new user
  async createUser(userData) {
    const client = await pool.connect();
    
    try {
      const { username, email, password, role, agent_id } = userData;
      
      // Check if username or email already exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE username = $1 OR email = $2',
        [username, email]
      );
      
      if (existingUser.rows.length > 0) {
        throw new Error('Username or email already exists');
      }
      
      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);
      
      // Insert new user
      const result = await client.query(`
        INSERT INTO users (username, email, password_hash, role, agent_id, is_active)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, username, email, role, agent_id, is_active, created_at
      `, [username, email, passwordHash, role, agent_id, true]);
      
      return {
        success: true,
        user: result.rows[0]
      };
      
    } finally {
      client.release();
    }
  }
  
  // Update user password
  async updatePassword(userId, currentPassword, newPassword) {
    const client = await pool.connect();
    
    try {
      // Get current user
      const userResult = await client.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [userId]
      );
      
      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }
      
      const user = userResult.rows[0];
      
      // Verify current password
      const isValidPassword = await bcrypt.compare(currentPassword, user.password_hash);
      
      if (!isValidPassword) {
        throw new Error('Current password is incorrect');
      }
      
      // Hash new password
      const newPasswordHash = await bcrypt.hash(newPassword, 10);
      
      // Update password
      await client.query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
        [newPasswordHash, userId]
      );
      
      return { success: true, message: 'Password updated successfully' };
      
    } finally {
      client.release();
    }
  }
  
  // Get user by ID
  async getUserById(userId) {
    const client = await pool.connect();
    
    try {
      const result = await client.query(`
        SELECT u.id, u.username, u.email, u.role, u.agent_id, u.is_active,
               a.name as agent_name, a.status as agent_status
        FROM users u
        LEFT JOIN agents a ON u.agent_id = a.id
        WHERE u.id = $1
      `, [userId]);
      
      if (result.rows.length === 0) {
        throw new Error('User not found');
      }
      
      return {
        success: true,
        user: result.rows[0]
      };
      
    } finally {
      client.release();
    }
  }
  
  // Get all users (admin only)
  async getAllUsers() {
    const client = await pool.connect();
    
    try {
      const result = await client.query(`
        SELECT u.id, u.username, u.email, u.role, u.agent_id, u.is_active,
               u.created_at, a.name as agent_name, a.status as agent_status
        FROM users u
        LEFT JOIN agents a ON u.agent_id = a.id
        ORDER BY u.created_at DESC
      `);
      
      return {
        success: true,
        users: result.rows
      };
      
    } finally {
      client.release();
    }
  }
  
  // Middleware to check authentication
  authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }
    
    const verification = this.verifyToken(token);
    
    if (!verification.success) {
      return res.status(403).json({ error: verification.error });
    }
    
    req.user = verification.user;
    next();
  }
  
  // Middleware to check admin role
  requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  }
  
  // Middleware to check agent role or admin
  requireAgent(req, res, next) {
    if (req.user.role !== 'agent' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Agent access required' });
    }
    next();
  }
}

module.exports = new AuthService();

