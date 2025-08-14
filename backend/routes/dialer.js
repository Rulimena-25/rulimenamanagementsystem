const express = require("express");
const router = express.Router();
const DialerService = require("../services/dialerService");
const authService = require("../services/authService");

const dialerService = new DialerService();

// Start progressive dialing
router.post('/start', async (req, res) => {
  try {
    const { campaignId, agentId } = req.body;
    
    if (!campaignId || !agentId) {
      return res.status(400).json({ error: 'Campaign ID and Agent ID are required' });
    }
    
    const result = await dialerService.startProgressiveDialing(campaignId, agentId);
    res.json(result);
  } catch (error) {
    console.error('Error starting dialer:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stop dialing
router.post('/stop', async (req, res) => {
  try {
    const result = await dialerService.stopDialing();
    res.json(result);
  } catch (error) {
    console.error('Error stopping dialer:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get dialing status
router.get('/status', async (req, res) => {
  try {
    const status = await dialerService.getDialingStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting dialer status:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update dialing settings
router.put('/settings', async (req, res) => {
  try {
    const settings = req.body;
    const result = await dialerService.updateDialingSettings(settings);
    res.json(result);
  } catch (error) {
    console.error('Error updating dialer settings:', error);
    res.status(500).json({ error: error.message });
  }
});

// Make manual call
router.post("/manual-call", authService.authenticateToken.bind(authService), authService.requireAgent.bind(authService), async (req, res) => {
  try {
    const { leadId, agentId, phoneNumber } = req.body;
    
    if (!leadId || !agentId || !phoneNumber) {
      return res.status(400).json({ error: 'Lead ID, Agent ID, and Phone Number are required' });
    }
    
    const result = await dialerService.makeManualCall(leadId, agentId, phoneNumber);
    res.json(result);
  } catch (error) {
    console.error('Error making manual call:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get call history
router.get('/calls', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, agentId, limit = 50 } = req.query;
    
    let query = `
      SELECT c.*, l.customer_id, l.product_id, a.name as agent_name
      FROM calls c
      LEFT JOIN leads l ON c.lead_id = l.id
      LEFT JOIN agents a ON c.agent_id = a.id
      WHERE 1=1
    `;
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      query += ` AND l.campaign_id = $${params.length}`;
    }
    
    if (agentId) {
      params.push(agentId);
      query += ` AND c.agent_id = $${params.length}`;
    }
    
    params.push(limit);
    query += ` ORDER BY c.created_at DESC LIMIT $${params.length}`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching call history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dialing statistics
router.get('/stats', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, agentId, date } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      whereClause += ` AND l.campaign_id = $${params.length}`;
    }
    
    if (agentId) {
      params.push(agentId);
      whereClause += ` AND c.agent_id = $${params.length}`;
    }
    
    if (date) {
      params.push(date);
      whereClause += ` AND DATE(c.created_at) = $${params.length}`;
    }
    
    const statsQuery = `
      SELECT 
        COUNT(*) as total_calls,
        COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
        COUNT(CASE WHEN c.status = 'no_answer' THEN 1 END) as no_answer_calls,
        COUNT(CASE WHEN c.status = 'busy' THEN 1 END) as busy_calls,
        COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
        COUNT(CASE WHEN c.status = 'failed' THEN 1 END) as failed_calls,
        AVG(c.duration) as avg_duration,
        SUM(c.duration) as total_duration
      FROM calls c
      LEFT JOIN leads l ON c.lead_id = l.id
      ${whereClause}
    `;
    
    const result = await pool.query(statsQuery, params);
    const stats = result.rows[0];
    
    // Calculate answer rate
    const answerRate = stats.total_calls > 0 
      ? (stats.answered_calls / stats.total_calls * 100).toFixed(2)
      : 0;
    
    res.json({
      ...stats,
      answer_rate: parseFloat(answerRate),
      total_calls: parseInt(stats.total_calls),
      answered_calls: parseInt(stats.answered_calls),
      no_answer_calls: parseInt(stats.no_answer_calls),
      busy_calls: parseInt(stats.busy_calls),
      voicemail_calls: parseInt(stats.voicemail_calls),
      failed_calls: parseInt(stats.failed_calls),
      avg_duration: parseFloat(stats.avg_duration) || 0,
      total_duration: parseInt(stats.total_duration) || 0
    });
  } catch (error) {
    console.error('Error fetching dialing stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

