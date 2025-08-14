const express = require("express");
const router = express.Router();
const authService = require("../services/authService");

// Get all agents
router.get("/", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const result = await pool.query('SELECT * FROM agents ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching agents:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new agent
router.post('/', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { name, email } = req.body;
    
    const result = await pool.query(
      'INSERT INTO agents (name, email) VALUES ($1, $2) RETURNING *',
      [name, email]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating agent:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update agent status
router.put('/:id/status', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { id } = req.params;
    const { status } = req.body;
    
    const result = await pool.query(
      'UPDATE agents SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Agent not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating agent:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

