const express = require('express');
const router = express.Router();
const AdvancedDialerService = require('../services/advancedDialerService');

const advancedDialerService = new AdvancedDialerService();

// Initialize advanced dialer tables on startup
advancedDialerService.initializeAdvancedDialerTables().catch(console.error);

// Start predictive dialing
router.post('/predictive/start', async (req, res) => {
  try {
    const { campaignId, agentIds, options } = req.body;
    
    if (!campaignId) {
      return res.status(400).json({ error: 'Campaign ID is required' });
    }
    
    const result = await advancedDialerService.startPredictiveDialing(campaignId, agentIds, options);
    res.json(result);
  } catch (error) {
    console.error('Error starting predictive dialing:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start turbo dialing
router.post('/turbo/start', async (req, res) => {
  try {
    const { campaignId, agentIds, options } = req.body;
    
    if (!campaignId) {
      return res.status(400).json({ error: 'Campaign ID is required' });
    }
    
    const result = await advancedDialerService.startTurboDialing(campaignId, agentIds, options);
    res.json(result);
  } catch (error) {
    console.error('Error starting turbo dialing:', error);
    res.status(500).json({ error: error.message });
  }
});

// Make manual call
router.post('/manual/call', async (req, res) => {
  try {
    const { leadId, agentId } = req.body;
    
    if (!leadId || !agentId) {
      return res.status(400).json({ error: 'Lead ID and Agent ID are required' });
    }
    
    const result = await advancedDialerService.makeManualCall(leadId, agentId);
    res.json(result);
  } catch (error) {
    console.error('Error making manual call:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stop any active dialing
router.post('/stop', async (req, res) => {
  try {
    const result = await advancedDialerService.stopDialing();
    res.json(result);
  } catch (error) {
    console.error('Error stopping dialing:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get dialer status
router.get('/status', async (req, res) => {
  try {
    const status = await advancedDialerService.getDialerStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting dialer status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get available dialer modes
router.get('/modes', async (req, res) => {
  try {
    const modes = await advancedDialerService.getDialerModes();
    res.json(modes);
  } catch (error) {
    console.error('Error getting dialer modes:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dialer performance statistics
router.get('/stats', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, mode, dateFrom, dateTo } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      whereClause += ` AND l.campaign_id = $${params.length}`;
    }
    
    if (mode) {
      params.push(mode);
      whereClause += ` AND c.dialer_mode = $${params.length}`;
    }
    
    if (dateFrom) {
      params.push(dateFrom);
      whereClause += ` AND DATE(c.created_at) >= $${params.length}`;
    }
    
    if (dateTo) {
      params.push(dateTo);
      whereClause += ` AND DATE(c.created_at) <= $${params.length}`;
    }
    
    const statsQuery = `
      SELECT 
        c.dialer_mode,
        COUNT(*) as total_calls,
        COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
        COUNT(CASE WHEN c.status = 'no_answer' THEN 1 END) as no_answer_calls,
        COUNT(CASE WHEN c.status = 'busy' THEN 1 END) as busy_calls,
        COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
        COUNT(CASE WHEN c.status = 'failed' THEN 1 END) as failed_calls,
        AVG(c.duration) as avg_duration,
        SUM(c.duration) as total_duration,
        AVG(EXTRACT(EPOCH FROM (c.completed_at - c.created_at))) as avg_call_time
      FROM calls c
      LEFT JOIN leads l ON c.lead_id = l.id
      ${whereClause}
      GROUP BY c.dialer_mode
      ORDER BY c.dialer_mode
    `;
    
    const result = await pool.query(statsQuery, params);
    
    const stats = result.rows.map(row => ({
      mode: row.dialer_mode,
      total_calls: parseInt(row.total_calls),
      answered_calls: parseInt(row.answered_calls),
      no_answer_calls: parseInt(row.no_answer_calls),
      busy_calls: parseInt(row.busy_calls),
      voicemail_calls: parseInt(row.voicemail_calls),
      failed_calls: parseInt(row.failed_calls),
      answer_rate: row.total_calls > 0 
        ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
        : 0,
      avg_duration: parseFloat(row.avg_duration) || 0,
      total_duration: parseInt(row.total_duration) || 0,
      avg_call_time: parseFloat(row.avg_call_time) || 0
    }));
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching dialer stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get agent performance by dialer mode
router.get('/agents/performance', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, mode, limit = 20 } = req.query;
    
    let whereClause = 'WHERE c.agent_id IS NOT NULL';
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      whereClause += ` AND l.campaign_id = $${params.length}`;
    }
    
    if (mode) {
      params.push(mode);
      whereClause += ` AND c.dialer_mode = $${params.length}`;
    }
    
    params.push(limit);
    
    const performanceQuery = `
      SELECT 
        a.id,
        a.name,
        a.email,
        c.dialer_mode,
        COUNT(*) as total_calls,
        COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
        AVG(c.duration) as avg_duration,
        SUM(c.duration) as total_talk_time,
        COUNT(DISTINCT DATE(c.created_at)) as active_days
      FROM calls c
      JOIN agents a ON c.agent_id = a.id
      LEFT JOIN leads l ON c.lead_id = l.id
      ${whereClause}
      GROUP BY a.id, a.name, a.email, c.dialer_mode
      ORDER BY answered_calls DESC, total_calls DESC
      LIMIT $${params.length}
    `;
    
    const result = await pool.query(performanceQuery, params);
    
    const performance = result.rows.map(row => ({
      agent: {
        id: row.id,
        name: row.name,
        email: row.email
      },
      mode: row.dialer_mode,
      total_calls: parseInt(row.total_calls),
      answered_calls: parseInt(row.answered_calls),
      answer_rate: row.total_calls > 0 
        ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
        : 0,
      avg_duration: parseFloat(row.avg_duration) || 0,
      total_talk_time: parseInt(row.total_talk_time) || 0,
      active_days: parseInt(row.active_days),
      calls_per_day: row.active_days > 0 
        ? (row.total_calls / row.active_days).toFixed(1)
        : 0
    }));
    
    res.json(performance);
  } catch (error) {
    console.error('Error fetching agent performance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get real-time dialer metrics
router.get('/metrics/realtime', async (req, res) => {
  try {
    const status = await advancedDialerService.getDialerStatus();
    
    // Get additional real-time data
    const { pool } = req.app.locals;
    
    // Current active calls
    const activeCallsQuery = `
      SELECT COUNT(*) as active_calls
      FROM calls 
      WHERE status = 'initiated' 
      AND created_at > CURRENT_TIMESTAMP - INTERVAL '5 minutes'
    `;
    
    const activeCallsResult = await pool.query(activeCallsQuery);
    const activeCalls = parseInt(activeCallsResult.rows[0].active_calls);
    
    // Calls in last hour
    const recentCallsQuery = `
      SELECT 
        COUNT(*) as total_calls,
        COUNT(CASE WHEN status = 'answered' THEN 1 END) as answered_calls
      FROM calls 
      WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour'
    `;
    
    const recentCallsResult = await pool.query(recentCallsQuery);
    const recentStats = recentCallsResult.rows[0];
    
    res.json({
      dialer_status: status,
      real_time_metrics: {
        active_calls: activeCalls,
        calls_last_hour: parseInt(recentStats.total_calls),
        answered_last_hour: parseInt(recentStats.answered_calls),
        answer_rate_last_hour: recentStats.total_calls > 0 
          ? ((recentStats.answered_calls / recentStats.total_calls) * 100).toFixed(2)
          : 0,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching real-time metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dialer session history
router.get('/sessions', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, limit = 20 } = req.query;
    
    let query = `
      SELECT 
        ds.*,
        c.name as campaign_name
      FROM dialer_sessions ds
      LEFT JOIN campaigns c ON ds.campaign_id = c.id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      query += ` AND ds.campaign_id = $${params.length}`;
    }
    
    params.push(limit);
    query += ` ORDER BY ds.started_at DESC LIMIT $${params.length}`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching dialer sessions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

