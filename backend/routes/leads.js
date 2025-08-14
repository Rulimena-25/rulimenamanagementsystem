const express = require("express");
const router = express.Router();
const authService = require("../services/authService");

// Get all leads
router.get("/", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const result = await pool.query('SELECT * FROM leads ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new lead
router.post("/", authService.authenticateToken.bind(authService), authService.requireAdmin.bind(authService), async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaign_id, customer_id, product_id, phone_number, phone_number_2 } = req.body;
    
    const result = await pool.query(
      'INSERT INTO leads (campaign_id, customer_id, product_id, phone_number, phone_number_2) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [campaign_id, customer_id, product_id, phone_number, phone_number_2]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update lead status
router.put('/:id/status', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { id } = req.params;
    const { status } = req.body;
    
    const result = await pool.query(
      'UPDATE leads SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [status, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

