const { Pool } = require('pg');

class RetryService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    // Default retry rules
    this.retryRules = {
      'no_answer': { maxRetries: 3, delayMinutes: 60 },
      'busy': { maxRetries: 2, delayMinutes: 30 },
      'voicemail': { maxRetries: 1, delayMinutes: 120 },
      'failed': { maxRetries: 2, delayMinutes: 15 }
    };
  }

  async scheduleRetry(leadId, callStatus, customDelay = null) {
    try {
      // Get lead information
      const leadResult = await this.pool.query(
        'SELECT * FROM leads WHERE id = $1',
        [leadId]
      );
      
      if (leadResult.rows.length === 0) {
        throw new Error('Lead not found');
      }
      
      const lead = leadResult.rows[0];
      
      // Check if retry is allowed for this status
      if (!this.retryRules[callStatus]) {
        console.log(`No retry rule for status: ${callStatus}`);
        return { scheduled: false, reason: 'No retry rule for this status' };
      }
      
      // Get current retry count
      const retryCount = await this.getRetryCount(leadId);
      const rule = this.retryRules[callStatus];
      
      if (retryCount >= rule.maxRetries) {
        // Mark lead as exhausted
        await this.pool.query(
          'UPDATE leads SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          ['exhausted', leadId]
        );
        
        return { 
          scheduled: false, 
          reason: `Maximum retries (${rule.maxRetries}) reached` 
        };
      }
      
      // Calculate next retry time
      const delayMinutes = customDelay || rule.delayMinutes;
      const nextRetryTime = new Date();
      nextRetryTime.setMinutes(nextRetryTime.getMinutes() + delayMinutes);
      
      // Create retry record
      const retryResult = await this.pool.query(`
        INSERT INTO lead_retries (
          lead_id, 
          retry_count, 
          original_status, 
          scheduled_time, 
          created_at
        ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        RETURNING *
      `, [leadId, retryCount + 1, callStatus, nextRetryTime]);
      
      // Update lead status to callback
      await this.pool.query(
        'UPDATE leads SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['callback', leadId]
      );
      
      return {
        scheduled: true,
        retryId: retryResult.rows[0].id,
        nextRetryTime: nextRetryTime,
        retryCount: retryCount + 1,
        maxRetries: rule.maxRetries
      };
      
    } catch (error) {
      console.error('Error scheduling retry:', error);
      throw error;
    }
  }

  async getRetryCount(leadId) {
    try {
      const result = await this.pool.query(
        'SELECT COUNT(*) as count FROM lead_retries WHERE lead_id = $1',
        [leadId]
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      console.error('Error getting retry count:', error);
      return 0;
    }
  }

  async getDueRetries(campaignId = null) {
    try {
      let query = `
        SELECT lr.*, l.phone_number, l.customer_id, l.campaign_id
        FROM lead_retries lr
        JOIN leads l ON lr.lead_id = l.id
        WHERE lr.scheduled_time <= CURRENT_TIMESTAMP 
        AND lr.executed = false
        AND l.status = 'callback'
      `;
      
      const params = [];
      
      if (campaignId) {
        params.push(campaignId);
        query += ` AND l.campaign_id = $${params.length}`;
      }
      
      query += ` ORDER BY lr.scheduled_time ASC`;
      
      const result = await this.pool.query(query, params);
      return result.rows;
      
    } catch (error) {
      console.error('Error getting due retries:', error);
      throw error;
    }
  }

  async executeRetry(retryId) {
    try {
      // Get retry information
      const retryResult = await this.pool.query(
        'SELECT * FROM lead_retries WHERE id = $1',
        [retryId]
      );
      
      if (retryResult.rows.length === 0) {
        throw new Error('Retry record not found');
      }
      
      const retry = retryResult.rows[0];
      
      // Mark retry as executed
      await this.pool.query(
        'UPDATE lead_retries SET executed = true, executed_at = CURRENT_TIMESTAMP WHERE id = $1',
        [retryId]
      );
      
      // Update lead status back to new for dialing
      await this.pool.query(
        'UPDATE leads SET status = $1, priority = priority + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['new', retry.lead_id]
      );
      
      return {
        retryId: retryId,
        leadId: retry.lead_id,
        executed: true
      };
      
    } catch (error) {
      console.error('Error executing retry:', error);
      throw error;
    }
  }

  async processScheduledRetries(campaignId = null) {
    try {
      const dueRetries = await this.getDueRetries(campaignId);
      const results = [];
      
      for (const retry of dueRetries) {
        try {
          const result = await this.executeRetry(retry.id);
          results.push(result);
        } catch (error) {
          console.error(`Error processing retry ${retry.id}:`, error);
          results.push({
            retryId: retry.id,
            leadId: retry.lead_id,
            executed: false,
            error: error.message
          });
        }
      }
      
      return {
        processed: results.length,
        successful: results.filter(r => r.executed).length,
        failed: results.filter(r => !r.executed).length,
        results: results
      };
      
    } catch (error) {
      console.error('Error processing scheduled retries:', error);
      throw error;
    }
  }

  async getRetryStats(campaignId = null) {
    try {
      let whereClause = '';
      const params = [];
      
      if (campaignId) {
        whereClause = 'WHERE l.campaign_id = $1';
        params.push(campaignId);
      }
      
      const statsQuery = `
        SELECT 
          COUNT(*) as total_retries,
          COUNT(CASE WHEN lr.executed = true THEN 1 END) as executed_retries,
          COUNT(CASE WHEN lr.executed = false AND lr.scheduled_time <= CURRENT_TIMESTAMP THEN 1 END) as due_retries,
          COUNT(CASE WHEN lr.executed = false AND lr.scheduled_time > CURRENT_TIMESTAMP THEN 1 END) as pending_retries,
          AVG(lr.retry_count) as avg_retry_count
        FROM lead_retries lr
        JOIN leads l ON lr.lead_id = l.id
        ${whereClause}
      `;
      
      const result = await this.pool.query(statsQuery, params);
      const stats = result.rows[0];
      
      return {
        total_retries: parseInt(stats.total_retries),
        executed_retries: parseInt(stats.executed_retries),
        due_retries: parseInt(stats.due_retries),
        pending_retries: parseInt(stats.pending_retries),
        avg_retry_count: parseFloat(stats.avg_retry_count) || 0
      };
      
    } catch (error) {
      console.error('Error getting retry stats:', error);
      throw error;
    }
  }

  async updateRetryRules(newRules) {
    try {
      // Validate rules
      for (const [status, rule] of Object.entries(newRules)) {
        if (!rule.maxRetries || !rule.delayMinutes) {
          throw new Error(`Invalid rule for status ${status}: missing maxRetries or delayMinutes`);
        }
        
        if (rule.maxRetries < 0 || rule.delayMinutes < 0) {
          throw new Error(`Invalid rule for status ${status}: values must be positive`);
        }
      }
      
      // Update rules
      this.retryRules = { ...this.retryRules, ...newRules };
      
      return {
        success: true,
        rules: this.retryRules
      };
      
    } catch (error) {
      console.error('Error updating retry rules:', error);
      throw error;
    }
  }

  async getRetryRules() {
    return this.retryRules;
  }

  async getLeadRetryHistory(leadId) {
    try {
      const result = await this.pool.query(`
        SELECT lr.*, c.status as call_status, c.duration, c.created_at as call_time
        FROM lead_retries lr
        LEFT JOIN calls c ON c.lead_id = lr.lead_id 
          AND c.created_at >= lr.created_at 
          AND c.created_at < COALESCE(lr.executed_at, CURRENT_TIMESTAMP)
        WHERE lr.lead_id = $1
        ORDER BY lr.created_at DESC
      `, [leadId]);
      
      return result.rows;
      
    } catch (error) {
      console.error('Error getting lead retry history:', error);
      throw error;
    }
  }

  // Create the retry table if it doesn't exist
  async initializeRetryTable() {
    try {
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS lead_retries (
          id SERIAL PRIMARY KEY,
          lead_id INTEGER REFERENCES leads(id),
          retry_count INTEGER NOT NULL,
          original_status VARCHAR(50) NOT NULL,
          scheduled_time TIMESTAMP NOT NULL,
          executed BOOLEAN DEFAULT false,
          executed_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      // Create index for performance
      await this.pool.query(`
        CREATE INDEX IF NOT EXISTS idx_lead_retries_scheduled 
        ON lead_retries(scheduled_time, executed)
      `);
      
      console.log('Retry table initialized successfully');
      
    } catch (error) {
      console.error('Error initializing retry table:', error);
      throw error;
    }
  }
}

module.exports = RetryService;

