const { Pool } = require('pg');

class AnalyticsService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
  }

  async getDashboardMetrics(campaignId = null, dateFrom = null, dateTo = null) {
    try {
      let whereClause = 'WHERE 1=1';
      const params = [];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND l.campaign_id = $${params.length}`;
      }

      if (dateFrom) {
        params.push(dateFrom);
        whereClause += ` AND DATE(c.created_at) >= $${params.length}`;
      }

      if (dateTo) {
        params.push(dateTo);
        whereClause += ` AND DATE(c.created_at) <= $${params.length}`;
      }

      // Main metrics query
      const metricsQuery = `
        SELECT 
          COUNT(*) as total_calls,
          COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
          COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
          COUNT(CASE WHEN c.status = 'no_answer' THEN 1 END) as no_answer_calls,
          COUNT(CASE WHEN c.status = 'busy' THEN 1 END) as busy_calls,
          COUNT(CASE WHEN c.status = 'failed' THEN 1 END) as failed_calls,
          AVG(c.duration) as avg_duration,
          SUM(c.duration) as total_duration,
          COUNT(DISTINCT c.agent_id) as active_agents,
          COUNT(DISTINCT l.campaign_id) as active_campaigns,
          COUNT(DISTINCT DATE(c.created_at)) as active_days
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        ${whereClause}
      `;

      const metricsResult = await this.pool.query(metricsQuery, params);
      const metrics = metricsResult.rows[0];

      // Calculate derived metrics
      const answerRate = metrics.total_calls > 0 
        ? ((metrics.answered_calls / metrics.total_calls) * 100).toFixed(2)
        : 0;

      const contactRate = metrics.total_calls > 0 
        ? (((parseInt(metrics.answered_calls) + parseInt(metrics.voicemail_calls)) / metrics.total_calls) * 100).toFixed(2)
        : 0;

      const callsPerDay = metrics.active_days > 0 
        ? (metrics.total_calls / metrics.active_days).toFixed(1)
        : 0;

      // Get lead statistics
      const leadsQuery = `
        SELECT 
          COUNT(*) as total_leads,
          COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
          COUNT(CASE WHEN status = 'contacted' THEN 1 END) as contacted_leads,
          COUNT(CASE WHEN status = 'callback' THEN 1 END) as callback_leads,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_leads,
          COUNT(CASE WHEN ai_score IS NOT NULL THEN 1 END) as scored_leads,
          AVG(ai_score) as avg_ai_score
        FROM leads l
        ${whereClause.replace('c.created_at', 'l.created_at')}
      `;

      const leadsResult = await this.pool.query(leadsQuery, params);
      const leadStats = leadsResult.rows[0];

      return {
        calls: {
          total: parseInt(metrics.total_calls),
          answered: parseInt(metrics.answered_calls),
          voicemail: parseInt(metrics.voicemail_calls),
          no_answer: parseInt(metrics.no_answer_calls),
          busy: parseInt(metrics.busy_calls),
          failed: parseInt(metrics.failed_calls),
          answer_rate: parseFloat(answerRate),
          contact_rate: parseFloat(contactRate),
          avg_duration: parseFloat(metrics.avg_duration) || 0,
          total_duration: parseInt(metrics.total_duration) || 0,
          calls_per_day: parseFloat(callsPerDay)
        },
        leads: {
          total: parseInt(leadStats.total_leads),
          new: parseInt(leadStats.new_leads),
          contacted: parseInt(leadStats.contacted_leads),
          callback: parseInt(leadStats.callback_leads),
          completed: parseInt(leadStats.completed_leads),
          scored: parseInt(leadStats.scored_leads),
          avg_score: parseFloat(leadStats.avg_ai_score) || 0,
          scoring_coverage: leadStats.total_leads > 0 
            ? ((leadStats.scored_leads / leadStats.total_leads) * 100).toFixed(2)
            : 0
        },
        resources: {
          active_agents: parseInt(metrics.active_agents),
          active_campaigns: parseInt(metrics.active_campaigns),
          active_days: parseInt(metrics.active_days)
        }
      };

    } catch (error) {
      console.error('Error getting dashboard metrics:', error);
      throw error;
    }
  }

  async getCallTrends(campaignId = null, days = 30) {
    try {
      let whereClause = 'WHERE DATE(c.created_at) >= CURRENT_DATE - INTERVAL $1 DAY';
      const params = [days];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND l.campaign_id = $${params.length}`;
      }

      const trendsQuery = `
        SELECT 
          DATE(c.created_at) as date,
          COUNT(*) as total_calls,
          COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
          COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
          AVG(c.duration) as avg_duration,
          COUNT(DISTINCT c.agent_id) as active_agents
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        ${whereClause}
        GROUP BY DATE(c.created_at)
        ORDER BY DATE(c.created_at)
      `;

      const result = await this.pool.query(trendsQuery, params);
      
      return result.rows.map(row => ({
        date: row.date,
        total_calls: parseInt(row.total_calls),
        answered_calls: parseInt(row.answered_calls),
        voicemail_calls: parseInt(row.voicemail_calls),
        answer_rate: row.total_calls > 0 
          ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
          : 0,
        avg_duration: parseFloat(row.avg_duration) || 0,
        active_agents: parseInt(row.active_agents)
      }));

    } catch (error) {
      console.error('Error getting call trends:', error);
      throw error;
    }
  }

  async getAgentPerformance(campaignId = null, dateFrom = null, dateTo = null) {
    try {
      let whereClause = 'WHERE c.agent_id IS NOT NULL';
      const params = [];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND l.campaign_id = $${params.length}`;
      }

      if (dateFrom) {
        params.push(dateFrom);
        whereClause += ` AND DATE(c.created_at) >= $${params.length}`;
      }

      if (dateTo) {
        params.push(dateTo);
        whereClause += ` AND DATE(c.created_at) <= $${params.length}`;
      }

      const performanceQuery = `
        SELECT 
          a.id,
          a.name,
          a.email,
          a.status,
          COUNT(*) as total_calls,
          COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
          COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
          AVG(c.duration) as avg_duration,
          SUM(c.duration) as total_talk_time,
          COUNT(DISTINCT DATE(c.created_at)) as active_days,
          COUNT(DISTINCT l.campaign_id) as campaigns_worked,
          MIN(c.created_at) as first_call,
          MAX(c.created_at) as last_call
        FROM agents a
        JOIN calls c ON a.id = c.agent_id
        JOIN leads l ON c.lead_id = l.id
        ${whereClause}
        GROUP BY a.id, a.name, a.email, a.status
        ORDER BY answered_calls DESC, total_calls DESC
      `;

      const result = await this.pool.query(performanceQuery, params);
      
      return result.rows.map(row => ({
        agent: {
          id: row.id,
          name: row.name,
          email: row.email,
          status: row.status
        },
        performance: {
          total_calls: parseInt(row.total_calls),
          answered_calls: parseInt(row.answered_calls),
          voicemail_calls: parseInt(row.voicemail_calls),
          answer_rate: row.total_calls > 0 
            ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
            : 0,
          contact_rate: row.total_calls > 0 
            ? (((parseInt(row.answered_calls) + parseInt(row.voicemail_calls)) / row.total_calls) * 100).toFixed(2)
            : 0,
          avg_duration: parseFloat(row.avg_duration) || 0,
          total_talk_time: parseInt(row.total_talk_time) || 0,
          active_days: parseInt(row.active_days),
          campaigns_worked: parseInt(row.campaigns_worked),
          calls_per_day: row.active_days > 0 
            ? (row.total_calls / row.active_days).toFixed(1)
            : 0,
          first_call: row.first_call,
          last_call: row.last_call
        }
      }));

    } catch (error) {
      console.error('Error getting agent performance:', error);
      throw error;
    }
  }

  async getCampaignAnalytics(campaignId = null) {
    try {
      let whereClause = 'WHERE 1=1';
      const params = [];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND c.id = $${params.length}`;
      }

      const analyticsQuery = `
        SELECT 
          c.id,
          c.name,
          c.status,
          c.created_at,
          COUNT(l.id) as total_leads,
          COUNT(CASE WHEN l.status = 'new' THEN 1 END) as new_leads,
          COUNT(CASE WHEN l.status = 'contacted' THEN 1 END) as contacted_leads,
          COUNT(CASE WHEN l.status = 'completed' THEN 1 END) as completed_leads,
          COUNT(calls.id) as total_calls,
          COUNT(CASE WHEN calls.status = 'answered' THEN 1 END) as answered_calls,
          AVG(calls.duration) as avg_call_duration,
          COUNT(DISTINCT calls.agent_id) as agents_assigned,
          AVG(l.ai_score) as avg_lead_score
        FROM campaigns c
        LEFT JOIN leads l ON c.id = l.campaign_id
        LEFT JOIN calls ON l.id = calls.lead_id
        ${whereClause}
        GROUP BY c.id, c.name, c.status, c.created_at
        ORDER BY c.created_at DESC
      `;

      const result = await this.pool.query(analyticsQuery, params);
      
      return result.rows.map(row => ({
        campaign: {
          id: row.id,
          name: row.name,
          status: row.status,
          created_at: row.created_at
        },
        metrics: {
          total_leads: parseInt(row.total_leads) || 0,
          new_leads: parseInt(row.new_leads) || 0,
          contacted_leads: parseInt(row.contacted_leads) || 0,
          completed_leads: parseInt(row.completed_leads) || 0,
          completion_rate: row.total_leads > 0 
            ? ((row.completed_leads / row.total_leads) * 100).toFixed(2)
            : 0,
          total_calls: parseInt(row.total_calls) || 0,
          answered_calls: parseInt(row.answered_calls) || 0,
          answer_rate: row.total_calls > 0 
            ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
            : 0,
          avg_call_duration: parseFloat(row.avg_call_duration) || 0,
          agents_assigned: parseInt(row.agents_assigned) || 0,
          avg_lead_score: parseFloat(row.avg_lead_score) || 0,
          calls_per_lead: row.total_leads > 0 
            ? (row.total_calls / row.total_leads).toFixed(2)
            : 0
        }
      }));

    } catch (error) {
      console.error('Error getting campaign analytics:', error);
      throw error;
    }
  }

  async getHourlyDistribution(campaignId = null, days = 7) {
    try {
      let whereClause = 'WHERE DATE(c.created_at) >= CURRENT_DATE - INTERVAL $1 DAY';
      const params = [days];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND l.campaign_id = $${params.length}`;
      }

      const distributionQuery = `
        SELECT 
          EXTRACT(hour FROM c.created_at) as hour,
          COUNT(*) as total_calls,
          COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
          AVG(c.duration) as avg_duration
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        ${whereClause}
        GROUP BY EXTRACT(hour FROM c.created_at)
        ORDER BY hour
      `;

      const result = await this.pool.query(distributionQuery, params);
      
      return result.rows.map(row => ({
        hour: parseInt(row.hour),
        total_calls: parseInt(row.total_calls),
        answered_calls: parseInt(row.answered_calls),
        answer_rate: row.total_calls > 0 
          ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
          : 0,
        avg_duration: parseFloat(row.avg_duration) || 0
      }));

    } catch (error) {
      console.error('Error getting hourly distribution:', error);
      throw error;
    }
  }

  async getDialerModeComparison(campaignId = null, days = 30) {
    try {
      let whereClause = 'WHERE DATE(c.created_at) >= CURRENT_DATE - INTERVAL $1 DAY';
      const params = [days];

      if (campaignId) {
        params.push(campaignId);
        whereClause += ` AND l.campaign_id = $${params.length}`;
      }

      const comparisonQuery = `
        SELECT 
          c.dialer_mode,
          COUNT(*) as total_calls,
          COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
          COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
          AVG(c.duration) as avg_duration,
          COUNT(DISTINCT c.agent_id) as agents_used,
          COUNT(DISTINCT DATE(c.created_at)) as active_days
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        ${whereClause}
        GROUP BY c.dialer_mode
        ORDER BY total_calls DESC
      `;

      const result = await this.pool.query(comparisonQuery, params);
      
      return result.rows.map(row => ({
        mode: row.dialer_mode,
        metrics: {
          total_calls: parseInt(row.total_calls),
          answered_calls: parseInt(row.answered_calls),
          voicemail_calls: parseInt(row.voicemail_calls),
          answer_rate: row.total_calls > 0 
            ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
            : 0,
          contact_rate: row.total_calls > 0 
            ? (((parseInt(row.answered_calls) + parseInt(row.voicemail_calls)) / row.total_calls) * 100).toFixed(2)
            : 0,
          avg_duration: parseFloat(row.avg_duration) || 0,
          agents_used: parseInt(row.agents_used),
          active_days: parseInt(row.active_days),
          calls_per_day: row.active_days > 0 
            ? (row.total_calls / row.active_days).toFixed(1)
            : 0
        }
      }));

    } catch (error) {
      console.error('Error getting dialer mode comparison:', error);
      throw error;
    }
  }

  async generateDailyReport(date = null) {
    try {
      const reportDate = date || new Date().toISOString().split('T')[0];
      
      const reportQuery = `
        SELECT 
          l.campaign_id,
          c.name as campaign_name,
          COUNT(calls.id) as total_calls,
          COUNT(CASE WHEN calls.status = 'answered' THEN 1 END) as answered_calls,
          COUNT(CASE WHEN calls.status = 'voicemail' THEN 1 END) as voicemail_calls,
          COUNT(CASE WHEN calls.status = 'no_answer' THEN 1 END) as no_answer_calls,
          COUNT(CASE WHEN calls.status = 'busy' THEN 1 END) as busy_calls,
          COUNT(CASE WHEN calls.status = 'failed' THEN 1 END) as failed_calls,
          AVG(calls.duration) as avg_duration,
          SUM(calls.duration) as total_duration,
          COUNT(DISTINCT calls.agent_id) as agents_active
        FROM campaigns c
        LEFT JOIN leads l ON c.id = l.campaign_id
        LEFT JOIN calls ON l.id = calls.lead_id AND DATE(calls.created_at) = $1
        GROUP BY l.campaign_id, c.name
        HAVING COUNT(calls.id) > 0
        ORDER BY total_calls DESC
      `;

      const result = await this.pool.query(reportQuery, [reportDate]);
      
      const report = {
        date: reportDate,
        summary: {
          total_campaigns: result.rows.length,
          total_calls: result.rows.reduce((sum, row) => sum + parseInt(row.total_calls), 0),
          total_answered: result.rows.reduce((sum, row) => sum + parseInt(row.answered_calls), 0),
          total_duration: result.rows.reduce((sum, row) => sum + parseInt(row.total_duration || 0), 0),
          total_agents: Math.max(...result.rows.map(row => parseInt(row.agents_active) || 0), 0)
        },
        campaigns: result.rows.map(row => ({
          campaign_id: row.campaign_id,
          campaign_name: row.campaign_name,
          total_calls: parseInt(row.total_calls),
          answered_calls: parseInt(row.answered_calls),
          voicemail_calls: parseInt(row.voicemail_calls),
          no_answer_calls: parseInt(row.no_answer_calls),
          busy_calls: parseInt(row.busy_calls),
          failed_calls: parseInt(row.failed_calls),
          answer_rate: row.total_calls > 0 
            ? ((row.answered_calls / row.total_calls) * 100).toFixed(2)
            : 0,
          avg_duration: parseFloat(row.avg_duration) || 0,
          total_duration: parseInt(row.total_duration) || 0,
          agents_active: parseInt(row.agents_active) || 0
        }))
      };

      // Calculate overall answer rate
      report.summary.answer_rate = report.summary.total_calls > 0 
        ? ((report.summary.total_answered / report.summary.total_calls) * 100).toFixed(2)
        : 0;

      return report;

    } catch (error) {
      console.error('Error generating daily report:', error);
      throw error;
    }
  }

  // Initialize analytics tables
  async initializeAnalyticsTables() {
    try {
      // Analytics tables are created in init.sql
      console.log('Analytics tables initialized successfully');
    } catch (error) {
      console.error('Error initializing analytics tables:', error);
      throw error;
    }
  }
}

module.exports = AnalyticsService;

