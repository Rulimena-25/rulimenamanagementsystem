const { Pool } = require('pg');
const redis = require('redis');

class DialerService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    this.redisClient = redis.createClient();
    this.isDialing = false;
    this.dialingInterval = null;
    this.callsPerMinute = 30; // Default pacing
    this.maxConcurrentCalls = 5;
    this.currentCalls = 0;
  }

  async startProgressiveDialing(campaignId, agentId) {
    if (this.isDialing) {
      throw new Error('Dialing already in progress');
    }

    this.isDialing = true;
    console.log(`Starting progressive dialing for campaign ${campaignId} with agent ${agentId}`);

    // Get available leads for the campaign
    const leads = await this.getAvailableLeads(campaignId);
    
    if (leads.length === 0) {
      throw new Error('No available leads for this campaign');
    }

    // Start dialing process
    this.dialingInterval = setInterval(async () => {
      try {
        if (this.currentCalls < this.maxConcurrentCalls) {
          await this.makeCall(campaignId, agentId);
        }
      } catch (error) {
        console.error('Error in dialing process:', error);
      }
    }, (60 / this.callsPerMinute) * 1000); // Convert calls per minute to interval

    return { status: 'started', campaignId, agentId };
  }

  async stopDialing() {
    if (this.dialingInterval) {
      clearInterval(this.dialingInterval);
      this.dialingInterval = null;
    }
    this.isDialing = false;
    this.currentCalls = 0;
    console.log('Progressive dialing stopped');
    return { status: 'stopped' };
  }

  async getAvailableLeads(campaignId) {
    const query = `
      SELECT * FROM leads 
      WHERE campaign_id = $1 
      AND status IN ('new', 'callback') 
      ORDER BY priority DESC, created_at ASC 
      LIMIT 100
    `;
    const result = await this.pool.query(query, [campaignId]);
    return result.rows;
  }

  async makeCall(campaignId, agentId) {
    try {
      // Get next lead to call
      const leads = await this.getAvailableLeads(campaignId);
      if (leads.length === 0) {
        console.log('No more leads available');
        await this.stopDialing();
        return;
      }

      const lead = leads[0];
      
      // Update lead status to 'calling'
      await this.updateLeadStatus(lead.id, 'calling');
      
      // Simulate call initiation (in real implementation, this would integrate with Asterisk)
      this.currentCalls++;
      
      // Create call record
      const callRecord = await this.createCallRecord(lead.id, agentId, lead.phone_number);
      
      console.log(`Initiating call to ${lead.phone_number} for lead ${lead.id}`);
      
      // Simulate call duration and outcome
      setTimeout(async () => {
        await this.handleCallCompletion(callRecord.id, lead.id);
      }, Math.random() * 30000 + 10000); // Random call duration 10-40 seconds
      
    } catch (error) {
      console.error('Error making call:', error);
      this.currentCalls = Math.max(0, this.currentCalls - 1);
    }
  }

  async createCallRecord(leadId, agentId, phoneNumber) {
    const query = `
      INSERT INTO calls (lead_id, agent_id, phone_number, status, created_at)
      VALUES ($1, $2, $3, 'initiated', CURRENT_TIMESTAMP)
      RETURNING *
    `;
    const result = await this.pool.query(query, [leadId, agentId, phoneNumber]);
    return result.rows[0];
  }

  async handleCallCompletion(callId, leadId) {
    try {
      // Simulate call outcomes
      const outcomes = ['answered', 'no_answer', 'busy', 'voicemail', 'failed'];
      const outcome = outcomes[Math.floor(Math.random() * outcomes.length)];
      const duration = Math.floor(Math.random() * 300) + 10; // 10-310 seconds
      
      // Update call record
      await this.pool.query(
        'UPDATE calls SET status = $1, duration = $2 WHERE id = $3',
        [outcome, duration, callId]
      );
      
      // Update lead status based on outcome
      let leadStatus = 'completed';
      if (outcome === 'no_answer' || outcome === 'busy') {
        leadStatus = 'callback';
      } else if (outcome === 'answered') {
        leadStatus = 'contacted';
      } else if (outcome === 'failed') {
        leadStatus = 'failed';
      }
      
      await this.updateLeadStatus(leadId, leadStatus);
      
      this.currentCalls = Math.max(0, this.currentCalls - 1);
      
      console.log(`Call completed: ${outcome}, Duration: ${duration}s, Lead: ${leadId}`);
      
    } catch (error) {
      console.error('Error handling call completion:', error);
      this.currentCalls = Math.max(0, this.currentCalls - 1);
    }
  }

  async updateLeadStatus(leadId, status) {
    const query = `
      UPDATE leads 
      SET status = $1, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $2
    `;
    await this.pool.query(query, [status, leadId]);
  }

  async getDialingStatus() {
    return {
      isDialing: this.isDialing,
      currentCalls: this.currentCalls,
      maxConcurrentCalls: this.maxConcurrentCalls,
      callsPerMinute: this.callsPerMinute
    };
  }

  async updateDialingSettings(settings) {
    if (settings.callsPerMinute) {
      this.callsPerMinute = settings.callsPerMinute;
    }
    if (settings.maxConcurrentCalls) {
      this.maxConcurrentCalls = settings.maxConcurrentCalls;
    }
    
    // Restart dialing with new settings if currently dialing
    if (this.isDialing && this.dialingInterval) {
      clearInterval(this.dialingInterval);
      this.dialingInterval = setInterval(async () => {
        try {
          if (this.currentCalls < this.maxConcurrentCalls) {
            // Note: We need to store current campaign and agent for restart
            // This is a simplified version
            console.log('Dialing with updated settings...');
          }
        } catch (error) {
          console.error('Error in updated dialing process:', error);
        }
      }, (60 / this.callsPerMinute) * 1000);
    }
    
    return this.getDialingStatus();
  }

  // Predictive Dialer Logic (Advanced)
  async startPredictiveDialing(campaignId) {
    // This would implement more sophisticated algorithms
    // considering agent availability, answer rates, etc.
    console.log('Predictive dialing not yet implemented');
    throw new Error('Predictive dialing feature coming soon');
  }

  // Manual Dialer
  async makeManualCall(leadId, agentId, phoneNumber) {
    try {
      const leadQuery = 'SELECT * FROM leads WHERE id = $1';
      const leadResult = await this.pool.query(leadQuery, [leadId]);
      
      if (leadResult.rows.length === 0) {
        throw new Error('Lead not found');
      }
      
      const lead = leadResult.rows[0];
      
      // Update lead status
      await this.updateLeadStatus(leadId, 'calling');
      
      // Create call record
      const callRecord = await this.createCallRecord(leadId, agentId, phoneNumber);
      
      console.log(`Manual call initiated to ${phoneNumber} for lead ${leadId}`);
      
      return {
        callId: callRecord.id,
        leadId: leadId,
        phoneNumber: lead.phone_number,
        status: 'initiated'
      };
      
    } catch (error) {
      console.error('Error making manual call:', error);
      throw error;
    }
  }
}

module.exports = DialerService;

