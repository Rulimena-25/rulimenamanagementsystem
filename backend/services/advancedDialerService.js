const { Pool } = require('pg');
const redis = require('redis');
const AIService = require('./aiService');

class AdvancedDialerService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    this.redisClient = redis.createClient();
    this.aiService = new AIService();
    
    // Dialer modes
    this.modes = {
      PROGRESSIVE: 'progressive',
      PREDICTIVE: 'predictive',
      MANUAL: 'manual',
      TURBO: 'turbo'
    };
    
    // Current dialer state
    this.dialerState = {
      isActive: false,
      mode: this.modes.PROGRESSIVE,
      campaignId: null,
      agentPool: [],
      currentCalls: 0,
      maxConcurrentCalls: 5,
      callsPerMinute: 30,
      predictiveRatio: 1.2, // Calls per available agent
      turboBlastSize: 10 // Number of simultaneous calls in turbo mode
    };
    
    // Performance metrics
    this.metrics = {
      totalCalls: 0,
      answeredCalls: 0,
      abandonedCalls: 0,
      avgWaitTime: 0,
      agentUtilization: 0
    };
  }

  async startPredictiveDialing(campaignId, agentIds, options = {}) {
    try {
      if (this.dialerState.isActive) {
        throw new Error('Dialer is already active');
      }

      // Validate agents
      const availableAgents = await this.getAvailableAgents(agentIds);
      if (availableAgents.length === 0) {
        throw new Error('No available agents found');
      }

      // Initialize predictive dialer
      this.dialerState = {
        ...this.dialerState,
        isActive: true,
        mode: this.modes.PREDICTIVE,
        campaignId: campaignId,
        agentPool: availableAgents,
        predictiveRatio: options.predictiveRatio || 1.2,
        maxConcurrentCalls: options.maxConcurrentCalls || availableAgents.length * 2
      };

      console.log(`Starting predictive dialing for campaign ${campaignId} with ${availableAgents.length} agents`);

      // Start predictive algorithm
      this.predictiveDialingLoop();

      return {
        status: 'started',
        mode: this.modes.PREDICTIVE,
        campaignId: campaignId,
        agentCount: availableAgents.length,
        predictiveRatio: this.dialerState.predictiveRatio
      };

    } catch (error) {
      console.error('Error starting predictive dialing:', error);
      throw error;
    }
  }

  async predictiveDialingLoop() {
    const interval = setInterval(async () => {
      try {
        if (!this.dialerState.isActive || this.dialerState.mode !== this.modes.PREDICTIVE) {
          clearInterval(interval);
          return;
        }

        // Calculate optimal number of calls based on agent availability
        const availableAgents = this.dialerState.agentPool.filter(agent => agent.status === 'available');
        const targetCalls = Math.floor(availableAgents.length * this.dialerState.predictiveRatio);
        const callsToMake = Math.max(0, targetCalls - this.dialerState.currentCalls);

        if (callsToMake > 0) {
          await this.makePredictiveCalls(callsToMake);
        }

        // Update metrics
        await this.updateMetrics();

      } catch (error) {
        console.error('Error in predictive dialing loop:', error);
      }
    }, 2000); // Check every 2 seconds
  }

  async makePredictiveCalls(numberOfCalls) {
    try {
      // Get prioritized leads using AI scoring
      const leads = await this.getPrioritizedLeads(this.dialerState.campaignId, numberOfCalls);
      
      for (const lead of leads) {
        if (this.dialerState.currentCalls >= this.dialerState.maxConcurrentCalls) {
          break;
        }

        await this.initiateCall(lead, 'predictive');
      }

    } catch (error) {
      console.error('Error making predictive calls:', error);
    }
  }

  async startTurboDialing(campaignId, agentIds, options = {}) {
    try {
      if (this.dialerState.isActive) {
        throw new Error('Dialer is already active');
      }

      const availableAgents = await this.getAvailableAgents(agentIds);
      if (availableAgents.length === 0) {
        throw new Error('No available agents found');
      }

      this.dialerState = {
        ...this.dialerState,
        isActive: true,
        mode: this.modes.TURBO,
        campaignId: campaignId,
        agentPool: availableAgents,
        turboBlastSize: options.turboBlastSize || 10,
        maxConcurrentCalls: options.maxConcurrentCalls || 50
      };

      console.log(`Starting turbo dialing for campaign ${campaignId} with blast size ${this.dialerState.turboBlastSize}`);

      // Start turbo blasting
      this.turboDialingLoop();

      return {
        status: 'started',
        mode: this.modes.TURBO,
        campaignId: campaignId,
        agentCount: availableAgents.length,
        blastSize: this.dialerState.turboBlastSize
      };

    } catch (error) {
      console.error('Error starting turbo dialing:', error);
      throw error;
    }
  }

  async turboDialingLoop() {
    const interval = setInterval(async () => {
      try {
        if (!this.dialerState.isActive || this.dialerState.mode !== this.modes.TURBO) {
          clearInterval(interval);
          return;
        }

        // Check if we can make more calls
        const availableSlots = this.dialerState.maxConcurrentCalls - this.dialerState.currentCalls;
        const callsToMake = Math.min(availableSlots, this.dialerState.turboBlastSize);

        if (callsToMake > 0) {
          await this.makeTurboCalls(callsToMake);
        }

        await this.updateMetrics();

      } catch (error) {
        console.error('Error in turbo dialing loop:', error);
      }
    }, 1000); // More aggressive - check every second
  }

  async makeTurboCalls(numberOfCalls) {
    try {
      const leads = await this.getPrioritizedLeads(this.dialerState.campaignId, numberOfCalls);
      
      // Make all calls simultaneously (turbo blast)
      const callPromises = leads.map(lead => this.initiateCall(lead, 'turbo'));
      await Promise.allSettled(callPromises);

    } catch (error) {
      console.error('Error making turbo calls:', error);
    }
  }

  async makeManualCall(leadId, agentId) {
    try {
      // Get lead and agent information
      const leadResult = await this.pool.query('SELECT * FROM leads WHERE id = $1', [leadId]);
      const agentResult = await this.pool.query('SELECT * FROM agents WHERE id = $1', [agentId]);

      if (leadResult.rows.length === 0) {
        throw new Error('Lead not found');
      }

      if (agentResult.rows.length === 0) {
        throw new Error('Agent not found');
      }

      const lead = leadResult.rows[0];
      const agent = agentResult.rows[0];

      if (agent.status !== 'available') {
        throw new Error('Agent is not available');
      }

      // Update agent status to busy
      await this.pool.query('UPDATE agents SET status = $1 WHERE id = $2', ['busy', agentId]);

      // Create call record
      const callRecord = await this.createCallRecord(leadId, agentId, lead.phone_number, 'manual');

      // Update lead status
      await this.pool.query('UPDATE leads SET status = $1 WHERE id = $2', ['calling', leadId]);

      console.log(`Manual call initiated: Lead ${leadId} -> Agent ${agentId}`);

      // Simulate call connection (in real implementation, this would interface with Asterisk)
      setTimeout(async () => {
        await this.handleCallCompletion(callRecord.id, leadId, agentId);
      }, Math.random() * 30000 + 5000); // 5-35 seconds

      return {
        callId: callRecord.id,
        leadId: leadId,
        agentId: agentId,
        phoneNumber: lead.phone_number,
        status: 'initiated',
        mode: 'manual'
      };

    } catch (error) {
      console.error('Error making manual call:', error);
      throw error;
    }
  }

  async getPrioritizedLeads(campaignId, limit) {
    try {
      // Use AI service to get prioritized leads
      const query = `
        SELECT l.*, 
               COALESCE(l.ai_score, 50) as score,
               (SELECT COUNT(*) FROM calls WHERE lead_id = l.id AND DATE(created_at) = CURRENT_DATE) as calls_today
        FROM leads l
        WHERE l.campaign_id = $1 
        AND l.status IN ('new', 'callback')
        AND (SELECT COUNT(*) FROM calls WHERE lead_id = l.id AND DATE(created_at) = CURRENT_DATE) < 3
        ORDER BY COALESCE(l.ai_score, 50) DESC, l.priority DESC, l.created_at ASC
        LIMIT $2
      `;

      const result = await this.pool.query(query, [campaignId, limit]);
      return result.rows;

    } catch (error) {
      console.error('Error getting prioritized leads:', error);
      return [];
    }
  }

  async initiateCall(lead, mode) {
    try {
      // Find available agent
      const availableAgent = this.dialerState.agentPool.find(agent => agent.status === 'available');
      
      if (!availableAgent && mode !== 'turbo') {
        console.log('No available agent for call');
        return;
      }

      // For turbo mode, we might not have enough agents, so queue the call
      const agentId = availableAgent ? availableAgent.id : null;

      // Create call record
      const callRecord = await this.createCallRecord(lead.id, agentId, lead.phone_number, mode);

      // Update counters
      this.dialerState.currentCalls++;

      // Update lead status
      await this.pool.query('UPDATE leads SET status = $1 WHERE id = $2', ['calling', lead.id]);

      if (availableAgent) {
        // Update agent status
        await this.pool.query('UPDATE agents SET status = $1 WHERE id = $2', ['busy', agentId]);
        availableAgent.status = 'busy';
      }

      console.log(`${mode} call initiated: Lead ${lead.id} -> Agent ${agentId || 'queued'}`);

      // Simulate call completion
      setTimeout(async () => {
        await this.handleCallCompletion(callRecord.id, lead.id, agentId);
      }, Math.random() * 25000 + 10000); // 10-35 seconds

      return callRecord;

    } catch (error) {
      console.error('Error initiating call:', error);
    }
  }

  async createCallRecord(leadId, agentId, phoneNumber, mode) {
    try {
      const query = `
        INSERT INTO calls (lead_id, agent_id, phone_number, status, dialer_mode, created_at)
        VALUES ($1, $2, $3, 'initiated', $4, CURRENT_TIMESTAMP)
        RETURNING *
      `;
      
      const result = await this.pool.query(query, [leadId, agentId, phoneNumber, mode]);
      return result.rows[0];

    } catch (error) {
      console.error('Error creating call record:', error);
      throw error;
    }
  }

  async handleCallCompletion(callId, leadId, agentId) {
    try {
      // Simulate call outcomes with realistic probabilities
      const outcomes = [
        { status: 'answered', probability: 0.25, duration: () => Math.random() * 300 + 60 },
        { status: 'no_answer', probability: 0.35, duration: () => Math.random() * 30 + 15 },
        { status: 'busy', probability: 0.15, duration: () => Math.random() * 10 + 5 },
        { status: 'voicemail', probability: 0.20, duration: () => Math.random() * 45 + 20 },
        { status: 'failed', probability: 0.05, duration: () => Math.random() * 5 + 2 }
      ];

      const random = Math.random();
      let cumulativeProbability = 0;
      let selectedOutcome = outcomes[0];

      for (const outcome of outcomes) {
        cumulativeProbability += outcome.probability;
        if (random <= cumulativeProbability) {
          selectedOutcome = outcome;
          break;
        }
      }

      const duration = Math.floor(selectedOutcome.duration());

      // Update call record
      await this.pool.query(
        'UPDATE calls SET status = $1, duration = $2, completed_at = CURRENT_TIMESTAMP WHERE id = $3',
        [selectedOutcome.status, duration, callId]
      );

      // Update lead status based on outcome
      let leadStatus = 'completed';
      if (selectedOutcome.status === 'no_answer' || selectedOutcome.status === 'busy') {
        leadStatus = 'callback';
      } else if (selectedOutcome.status === 'answered') {
        leadStatus = 'contacted';
      } else if (selectedOutcome.status === 'failed') {
        leadStatus = 'failed';
      }

      await this.pool.query('UPDATE leads SET status = $1 WHERE id = $2', [leadStatus, leadId]);

      // Free up agent if assigned
      if (agentId) {
        await this.pool.query('UPDATE agents SET status = $1 WHERE id = $2', ['available', agentId]);
        
        // Update agent in pool
        const agent = this.dialerState.agentPool.find(a => a.id === agentId);
        if (agent) {
          agent.status = 'available';
        }
      }

      // Update counters
      this.dialerState.currentCalls = Math.max(0, this.dialerState.currentCalls - 1);

      // Update metrics
      this.metrics.totalCalls++;
      if (selectedOutcome.status === 'answered') {
        this.metrics.answeredCalls++;
      }

      // AI voicemail detection
      if (selectedOutcome.status === 'voicemail') {
        await this.aiService.detectVoicemail(callId);
      }

      console.log(`Call completed: ${selectedOutcome.status}, Duration: ${duration}s, Lead: ${leadId}`);

    } catch (error) {
      console.error('Error handling call completion:', error);
      
      // Ensure counters are updated even on error
      this.dialerState.currentCalls = Math.max(0, this.dialerState.currentCalls - 1);
      
      if (agentId) {
        await this.pool.query('UPDATE agents SET status = $1 WHERE id = $2', ['available', agentId]);
      }
    }
  }

  async getAvailableAgents(agentIds = null) {
    try {
      let query = 'SELECT * FROM agents WHERE status = $1';
      const params = ['available'];

      if (agentIds && agentIds.length > 0) {
        query += ` AND id = ANY($2)`;
        params.push(agentIds);
      }

      const result = await this.pool.query(query, params);
      return result.rows;

    } catch (error) {
      console.error('Error getting available agents:', error);
      return [];
    }
  }

  async stopDialing() {
    try {
      this.dialerState.isActive = false;
      
      // Reset agent statuses
      for (const agent of this.dialerState.agentPool) {
        await this.pool.query('UPDATE agents SET status = $1 WHERE id = $2', ['available', agent.id]);
      }

      const mode = this.dialerState.mode;
      
      // Reset state
      this.dialerState = {
        ...this.dialerState,
        isActive: false,
        campaignId: null,
        agentPool: [],
        currentCalls: 0
      };

      console.log(`${mode} dialing stopped`);

      return {
        status: 'stopped',
        mode: mode,
        finalMetrics: { ...this.metrics }
      };

    } catch (error) {
      console.error('Error stopping dialing:', error);
      throw error;
    }
  }

  async updateMetrics() {
    try {
      // Calculate agent utilization
      const busyAgents = this.dialerState.agentPool.filter(agent => agent.status === 'busy').length;
      const totalAgents = this.dialerState.agentPool.length;
      
      this.metrics.agentUtilization = totalAgents > 0 ? (busyAgents / totalAgents) * 100 : 0;

      // Store metrics in Redis for real-time access
      await this.redisClient.setex('dialer:metrics', 60, JSON.stringify(this.metrics));

    } catch (error) {
      console.error('Error updating metrics:', error);
    }
  }

  async getDialerStatus() {
    return {
      ...this.dialerState,
      metrics: this.metrics,
      timestamp: new Date().toISOString()
    };
  }

  async getDialerModes() {
    return {
      modes: this.modes,
      descriptions: {
        [this.modes.PROGRESSIVE]: 'One call per available agent, sequential dialing',
        [this.modes.PREDICTIVE]: 'Multiple calls per agent based on answer rate prediction',
        [this.modes.MANUAL]: 'Agent-initiated calls, full control',
        [this.modes.TURBO]: 'High-volume blast dialing with call queuing'
      }
    };
  }

  // Initialize advanced dialer tables
  async initializeAdvancedDialerTables() {
    try {
      // Add dialer mode column to calls table
      await this.pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS dialer_mode VARCHAR(20) DEFAULT 'progressive',
        ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP
      `);

      // Create dialer sessions table for tracking
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS dialer_sessions (
          id SERIAL PRIMARY KEY,
          campaign_id INTEGER REFERENCES campaigns(id),
          mode VARCHAR(20) NOT NULL,
          agent_count INTEGER,
          total_calls INTEGER DEFAULT 0,
          answered_calls INTEGER DEFAULT 0,
          abandoned_calls INTEGER DEFAULT 0,
          avg_wait_time DECIMAL(5,2),
          started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          ended_at TIMESTAMP
        )
      `);

      // Create indexes
      await this.pool.query(`
        CREATE INDEX IF NOT EXISTS idx_calls_dialer_mode 
        ON calls(dialer_mode, created_at)
      `);

      console.log('Advanced dialer tables initialized successfully');

    } catch (error) {
      console.error('Error initializing advanced dialer tables:', error);
      throw error;
    }
  }
}

module.exports = AdvancedDialerService;

