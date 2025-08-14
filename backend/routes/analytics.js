const express = require('express');
const router = express.Router();
const AnalyticsService = require('../services/analyticsService');

const analyticsService = new AnalyticsService();

// Initialize analytics tables on startup
analyticsService.initializeAnalyticsTables().catch(console.error);

// Get dashboard metrics
router.get('/dashboard', async (req, res) => {
  try {
    const { campaignId, dateFrom, dateTo } = req.query;
    
    const metrics = await analyticsService.getDashboardMetrics(campaignId, dateFrom, dateTo);
    res.json(metrics);
  } catch (error) {
    console.error('Error fetching dashboard metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get call trends
router.get('/trends', async (req, res) => {
  try {
    const { campaignId, days = 30 } = req.query;
    
    const trends = await analyticsService.getCallTrends(campaignId, parseInt(days));
    res.json(trends);
  } catch (error) {
    console.error('Error fetching call trends:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get agent performance
router.get('/agents', async (req, res) => {
  try {
    const { campaignId, dateFrom, dateTo } = req.query;
    
    const performance = await analyticsService.getAgentPerformance(campaignId, dateFrom, dateTo);
    res.json(performance);
  } catch (error) {
    console.error('Error fetching agent performance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get campaign analytics
router.get('/campaigns', async (req, res) => {
  try {
    const { campaignId } = req.query;
    
    const analytics = await analyticsService.getCampaignAnalytics(campaignId);
    res.json(analytics);
  } catch (error) {
    console.error('Error fetching campaign analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get hourly call distribution
router.get('/hourly', async (req, res) => {
  try {
    const { campaignId, days = 7 } = req.query;
    
    const distribution = await analyticsService.getHourlyDistribution(campaignId, parseInt(days));
    res.json(distribution);
  } catch (error) {
    console.error('Error fetching hourly distribution:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dialer mode comparison
router.get('/dialer-modes', async (req, res) => {
  try {
    const { campaignId, days = 30 } = req.query;
    
    const comparison = await analyticsService.getDialerModeComparison(campaignId, parseInt(days));
    res.json(comparison);
  } catch (error) {
    console.error('Error fetching dialer mode comparison:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate daily report
router.get('/report/daily', async (req, res) => {
  try {
    const { date } = req.query;
    
    const report = await analyticsService.generateDailyReport(date);
    res.json(report);
  } catch (error) {
    console.error('Error generating daily report:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get real-time statistics
router.get('/realtime', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    
    // Current active calls
    const activeCallsQuery = `
      SELECT COUNT(*) as active_calls
      FROM calls 
      WHERE status = 'initiated' 
      AND created_at > CURRENT_TIMESTAMP - INTERVAL '5 minutes'
    `;
    
    // Available agents
    const availableAgentsQuery = `
      SELECT COUNT(*) as available_agents
      FROM agents 
      WHERE status = 'available'
    `;
    
    // Today's stats
    const todayStatsQuery = `
      SELECT 
        COUNT(*) as calls_today,
        COUNT(CASE WHEN status = 'answered' THEN 1 END) as answered_today,
        AVG(duration) as avg_duration_today
      FROM calls 
      WHERE DATE(created_at) = CURRENT_DATE
    `;
    
    // Current hour stats
    const currentHourQuery = `
      SELECT 
        COUNT(*) as calls_this_hour,
        COUNT(CASE WHEN status = 'answered' THEN 1 END) as answered_this_hour
      FROM calls 
      WHERE created_at >= DATE_TRUNC('hour', CURRENT_TIMESTAMP)
    `;
    
    const [activeCallsResult, availableAgentsResult, todayStatsResult, currentHourResult] = await Promise.all([
      pool.query(activeCallsQuery),
      pool.query(availableAgentsQuery),
      pool.query(todayStatsQuery),
      pool.query(currentHourQuery)
    ]);
    
    const activeCalls = parseInt(activeCallsResult.rows[0].active_calls);
    const availableAgents = parseInt(availableAgentsResult.rows[0].available_agents);
    const todayStats = todayStatsResult.rows[0];
    const currentHourStats = currentHourResult.rows[0];
    
    res.json({
      timestamp: new Date().toISOString(),
      active_calls: activeCalls,
      available_agents: availableAgents,
      today: {
        total_calls: parseInt(todayStats.calls_today),
        answered_calls: parseInt(todayStats.answered_today),
        answer_rate: todayStats.calls_today > 0 
          ? ((todayStats.answered_today / todayStats.calls_today) * 100).toFixed(2)
          : 0,
        avg_duration: parseFloat(todayStats.avg_duration_today) || 0
      },
      current_hour: {
        total_calls: parseInt(currentHourStats.calls_this_hour),
        answered_calls: parseInt(currentHourStats.answered_this_hour),
        answer_rate: currentHourStats.calls_this_hour > 0 
          ? ((currentHourStats.answered_this_hour / currentHourStats.calls_this_hour) * 100).toFixed(2)
          : 0
      }
    });
  } catch (error) {
    console.error('Error fetching real-time statistics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export data for external analysis
router.get('/export', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { type, campaignId, dateFrom, dateTo, format = 'json' } = req.query;
    
    let query = '';
    let params = [];
    let filename = '';
    
    switch (type) {
      case 'calls':
        query = `
          SELECT 
            c.*,
            l.customer_id,
            l.product_id,
            l.campaign_id,
            a.name as agent_name,
            camp.name as campaign_name
          FROM calls c
          LEFT JOIN leads l ON c.lead_id = l.id
          LEFT JOIN agents a ON c.agent_id = a.id
          LEFT JOIN campaigns camp ON l.campaign_id = camp.id
          WHERE 1=1
        `;
        filename = 'calls_export';
        break;
        
      case 'leads':
        query = `
          SELECT 
            l.*,
            c.name as campaign_name,
            COUNT(calls.id) as total_calls,
            MAX(calls.created_at) as last_call_date
          FROM leads l
          LEFT JOIN campaigns c ON l.campaign_id = c.id
          LEFT JOIN calls ON l.id = calls.lead_id
          WHERE 1=1
        `;
        filename = 'leads_export';
        break;
        
      case 'agents':
        query = `
          SELECT 
            a.*,
            COUNT(c.id) as total_calls,
            COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
            AVG(c.duration) as avg_duration
          FROM agents a
          LEFT JOIN calls c ON a.id = c.agent_id
          WHERE 1=1
        `;
        filename = 'agents_export';
        break;
        
      default:
        return res.status(400).json({ error: 'Invalid export type' });
    }
    
    // Add filters
    if (campaignId && type !== 'agents') {
      params.push(campaignId);
      if (type === 'calls') {
        query += ` AND l.campaign_id = $${params.length}`;
      } else {
        query += ` AND l.campaign_id = $${params.length}`;
      }
    }
    
    if (dateFrom) {
      params.push(dateFrom);
      if (type === 'calls') {
        query += ` AND DATE(c.created_at) >= $${params.length}`;
      } else if (type === 'leads') {
        query += ` AND DATE(l.created_at) >= $${params.length}`;
      } else {
        query += ` AND DATE(a.created_at) >= $${params.length}`;
      }
    }
    
    if (dateTo) {
      params.push(dateTo);
      if (type === 'calls') {
        query += ` AND DATE(c.created_at) <= $${params.length}`;
      } else if (type === 'leads') {
        query += ` AND DATE(l.created_at) <= $${params.length}`;
      } else {
        query += ` AND DATE(a.created_at) <= $${params.length}`;
      }
    }
    
    // Add GROUP BY for leads and agents
    if (type === 'leads') {
      query += ' GROUP BY l.id, c.name';
    } else if (type === 'agents') {
      query += ' GROUP BY a.id';
    }
    
    query += ' ORDER BY created_at DESC';
    
    const result = await pool.query(query, params);
    
    if (format === 'csv') {
      // Convert to CSV
      const csv = convertToCSV(result.rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
      res.send(csv);
    } else {
      res.json({
        type: type,
        count: result.rows.length,
        data: result.rows
      });
    }
  } catch (error) {
    console.error('Error exporting data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to convert JSON to CSV
function convertToCSV(data) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0]);
  const csvHeaders = headers.join(',');
  
  const csvRows = data.map(row => {
    return headers.map(header => {
      const value = row[header];
      // Escape commas and quotes
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value || '';
    }).join(',');
  });
  
  return [csvHeaders, ...csvRows].join('\n');
}

module.exports = router;

