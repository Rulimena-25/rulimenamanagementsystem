const { Pool } = require('pg');

class AIService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    // Lead scoring weights
    this.scoringWeights = {
      callHistory: 0.3,
      timeOfDay: 0.2,
      dayOfWeek: 0.15,
      previousOutcome: 0.25,
      leadAge: 0.1
    };
    
    // Optimal calling times (hours in 24-format)
    this.optimalTimes = {
      weekday: { start: 9, end: 17 },
      weekend: { start: 10, end: 16 }
    };
  }

  async calculateLeadScore(leadId) {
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
      
      // Get call history for this lead
      const callHistory = await this.getLeadCallHistory(leadId);
      
      // Calculate individual scores
      const callHistoryScore = this.calculateCallHistoryScore(callHistory);
      const timeScore = this.calculateTimeScore();
      const outcomeScore = this.calculatePreviousOutcomeScore(callHistory);
      const ageScore = this.calculateLeadAgeScore(lead.created_at);
      
      // Calculate weighted total score
      const totalScore = (
        callHistoryScore * this.scoringWeights.callHistory +
        timeScore * this.scoringWeights.timeOfDay +
        timeScore * this.scoringWeights.dayOfWeek +
        outcomeScore * this.scoringWeights.previousOutcome +
        ageScore * this.scoringWeights.leadAge
      );
      
      // Normalize to 0-100 scale
      const normalizedScore = Math.min(100, Math.max(0, totalScore * 100));
      
      // Update lead with calculated score
      await this.pool.query(
        'UPDATE leads SET ai_score = $1, score_updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [normalizedScore, leadId]
      );
      
      return {
        leadId: leadId,
        score: normalizedScore,
        breakdown: {
          callHistory: callHistoryScore,
          timeOfDay: timeScore,
          previousOutcome: outcomeScore,
          leadAge: ageScore
        }
      };
      
    } catch (error) {
      console.error('Error calculating lead score:', error);
      throw error;
    }
  }

  async getLeadCallHistory(leadId) {
    try {
      const result = await this.pool.query(`
        SELECT * FROM calls 
        WHERE lead_id = $1 
        ORDER BY created_at DESC 
        LIMIT 10
      `, [leadId]);
      
      return result.rows;
    } catch (error) {
      console.error('Error getting call history:', error);
      return [];
    }
  }

  calculateCallHistoryScore(callHistory) {
    if (callHistory.length === 0) return 0.8; // New leads get high score
    
    const totalCalls = callHistory.length;
    const answeredCalls = callHistory.filter(call => call.status === 'answered').length;
    const recentCalls = callHistory.filter(call => {
      const callDate = new Date(call.created_at);
      const daysSince = (Date.now() - callDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysSince <= 7; // Recent calls in last 7 days
    }).length;
    
    // Higher score for leads with good answer rate and not over-called recently
    const answerRate = answeredCalls / totalCalls;
    const recentCallPenalty = Math.min(recentCalls * 0.1, 0.5); // Max 50% penalty
    
    return Math.max(0, answerRate - recentCallPenalty);
  }

  calculateTimeScore() {
    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday
    
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const optimalTime = isWeekend ? this.optimalTimes.weekend : this.optimalTimes.weekday;
    
    if (hour >= optimalTime.start && hour <= optimalTime.end) {
      return 1.0; // Perfect time
    } else if (hour >= optimalTime.start - 2 && hour <= optimalTime.end + 2) {
      return 0.7; // Good time
    } else {
      return 0.3; // Poor time
    }
  }

  calculatePreviousOutcomeScore(callHistory) {
    if (callHistory.length === 0) return 0.8;
    
    const lastCall = callHistory[0];
    const outcomeScores = {
      'answered': 0.9,
      'voicemail': 0.6,
      'no_answer': 0.5,
      'busy': 0.4,
      'failed': 0.2
    };
    
    return outcomeScores[lastCall.status] || 0.5;
  }

  calculateLeadAgeScore(createdAt) {
    const leadDate = new Date(createdAt);
    const daysSinceCreated = (Date.now() - leadDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysSinceCreated <= 1) return 1.0; // Fresh leads
    if (daysSinceCreated <= 7) return 0.8; // Week old
    if (daysSinceCreated <= 30) return 0.6; // Month old
    return 0.3; // Older leads
  }

  async detectVoicemail(callId, audioData = null) {
    try {
      // In a real implementation, this would use audio analysis
      // For now, we'll simulate voicemail detection based on call duration and patterns
      
      const callResult = await this.pool.query(
        'SELECT * FROM calls WHERE id = $1',
        [callId]
      );
      
      if (callResult.rows.length === 0) {
        throw new Error('Call not found');
      }
      
      const call = callResult.rows[0];
      
      // Simple heuristic: calls longer than 10 seconds but shorter than 60 seconds
      // with no agent interaction might be voicemail
      const isLikelyVoicemail = call.duration > 10 && call.duration < 60;
      
      // Update call with voicemail detection result
      await this.pool.query(
        'UPDATE calls SET is_voicemail = $1, voicemail_confidence = $2 WHERE id = $3',
        [isLikelyVoicemail, isLikelyVoicemail ? 0.75 : 0.25, callId]
      );
      
      return {
        callId: callId,
        isVoicemail: isLikelyVoicemail,
        confidence: isLikelyVoicemail ? 0.75 : 0.25,
        method: 'duration_heuristic'
      };
      
    } catch (error) {
      console.error('Error detecting voicemail:', error);
      throw error;
    }
  }

  async optimizeCallTiming(campaignId) {
    try {
      // Analyze historical call data to find optimal calling times
      const analysisResult = await this.pool.query(`
        SELECT 
          EXTRACT(hour FROM created_at) as hour,
          EXTRACT(dow FROM created_at) as day_of_week,
          COUNT(*) as total_calls,
          COUNT(CASE WHEN status = 'answered' THEN 1 END) as answered_calls,
          AVG(duration) as avg_duration
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        WHERE l.campaign_id = $1
        GROUP BY EXTRACT(hour FROM created_at), EXTRACT(dow FROM created_at)
        HAVING COUNT(*) >= 5
        ORDER BY (COUNT(CASE WHEN status = 'answered' THEN 1 END)::float / COUNT(*)) DESC
      `, [campaignId]);
      
      const timeAnalysis = analysisResult.rows.map(row => ({
        hour: parseInt(row.hour),
        dayOfWeek: parseInt(row.day_of_week),
        totalCalls: parseInt(row.total_calls),
        answeredCalls: parseInt(row.answered_calls),
        answerRate: (row.answered_calls / row.total_calls * 100).toFixed(2),
        avgDuration: parseFloat(row.avg_duration) || 0
      }));
      
      // Find best times (top 25% by answer rate)
      const sortedTimes = timeAnalysis.sort((a, b) => b.answerRate - a.answerRate);
      const bestTimesCount = Math.ceil(sortedTimes.length * 0.25);
      const bestTimes = sortedTimes.slice(0, bestTimesCount);
      
      return {
        campaignId: campaignId,
        analysis: timeAnalysis,
        recommendations: {
          bestTimes: bestTimes,
          worstTimes: sortedTimes.slice(-bestTimesCount),
          optimalHours: this.extractOptimalHours(bestTimes),
          optimalDays: this.extractOptimalDays(bestTimes)
        }
      };
      
    } catch (error) {
      console.error('Error optimizing call timing:', error);
      throw error;
    }
  }

  extractOptimalHours(bestTimes) {
    const hourCounts = {};
    bestTimes.forEach(time => {
      hourCounts[time.hour] = (hourCounts[time.hour] || 0) + 1;
    });
    
    return Object.entries(hourCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([hour, count]) => ({ hour: parseInt(hour), frequency: count }));
  }

  extractOptimalDays(bestTimes) {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayCounts = {};
    
    bestTimes.forEach(time => {
      dayCounts[time.dayOfWeek] = (dayCounts[time.dayOfWeek] || 0) + 1;
    });
    
    return Object.entries(dayCounts)
      .sort(([,a], [,b]) => b - a)
      .map(([day, count]) => ({ 
        dayOfWeek: parseInt(day), 
        dayName: dayNames[parseInt(day)], 
        frequency: count 
      }));
  }

  async batchCalculateLeadScores(campaignId = null, limit = 100) {
    try {
      let query = 'SELECT id FROM leads WHERE 1=1';
      const params = [];
      
      if (campaignId) {
        params.push(campaignId);
        query += ` AND campaign_id = $${params.length}`;
      }
      
      // Prioritize leads that haven't been scored recently
      query += ` AND (ai_score IS NULL OR score_updated_at < CURRENT_TIMESTAMP - INTERVAL '24 hours')`;
      query += ` ORDER BY score_updated_at ASC NULLS FIRST LIMIT $${params.length + 1}`;
      params.push(limit);
      
      const leadsResult = await this.pool.query(query, params);
      const results = [];
      
      for (const lead of leadsResult.rows) {
        try {
          const score = await this.calculateLeadScore(lead.id);
          results.push(score);
        } catch (error) {
          console.error(`Error scoring lead ${lead.id}:`, error);
          results.push({
            leadId: lead.id,
            error: error.message
          });
        }
      }
      
      return {
        processed: results.length,
        successful: results.filter(r => !r.error).length,
        failed: results.filter(r => r.error).length,
        results: results
      };
      
    } catch (error) {
      console.error('Error in batch lead scoring:', error);
      throw error;
    }
  }

  async getAIStats(campaignId = null) {
    try {
      let whereClause = '';
      const params = [];
      
      if (campaignId) {
        whereClause = 'WHERE campaign_id = $1';
        params.push(campaignId);
      }
      
      const statsQuery = `
        SELECT 
          COUNT(*) as total_leads,
          COUNT(CASE WHEN ai_score IS NOT NULL THEN 1 END) as scored_leads,
          AVG(ai_score) as avg_score,
          COUNT(CASE WHEN ai_score >= 80 THEN 1 END) as high_score_leads,
          COUNT(CASE WHEN ai_score >= 60 AND ai_score < 80 THEN 1 END) as medium_score_leads,
          COUNT(CASE WHEN ai_score < 60 THEN 1 END) as low_score_leads
        FROM leads 
        ${whereClause}
      `;
      
      const result = await this.pool.query(statsQuery, params);
      const stats = result.rows[0];
      
      // Get voicemail detection stats
      const voicemailQuery = `
        SELECT 
          COUNT(*) as total_calls,
          COUNT(CASE WHEN is_voicemail = true THEN 1 END) as voicemail_calls,
          AVG(voicemail_confidence) as avg_confidence
        FROM calls c
        JOIN leads l ON c.lead_id = l.id
        ${whereClause.replace('campaign_id', 'l.campaign_id')}
      `;
      
      const voicemailResult = await this.pool.query(voicemailQuery, params);
      const voicemailStats = voicemailResult.rows[0];
      
      return {
        leadScoring: {
          total_leads: parseInt(stats.total_leads),
          scored_leads: parseInt(stats.scored_leads),
          scoring_coverage: stats.total_leads > 0 
            ? ((stats.scored_leads / stats.total_leads) * 100).toFixed(2)
            : 0,
          avg_score: parseFloat(stats.avg_score) || 0,
          high_score_leads: parseInt(stats.high_score_leads),
          medium_score_leads: parseInt(stats.medium_score_leads),
          low_score_leads: parseInt(stats.low_score_leads)
        },
        voicemailDetection: {
          total_calls: parseInt(voicemailStats.total_calls),
          voicemail_calls: parseInt(voicemailStats.voicemail_calls),
          voicemail_rate: voicemailStats.total_calls > 0 
            ? ((voicemailStats.voicemail_calls / voicemailStats.total_calls) * 100).toFixed(2)
            : 0,
          avg_confidence: parseFloat(voicemailStats.avg_confidence) || 0
        }
      };
      
    } catch (error) {
      console.error('Error getting AI stats:', error);
      throw error;
    }
  }

  // Initialize AI tables
  async initializeAITables() {
    try {
      // Add AI columns to existing tables
      await this.pool.query(`
        ALTER TABLE leads 
        ADD COLUMN IF NOT EXISTS ai_score DECIMAL(5,2),
        ADD COLUMN IF NOT EXISTS score_updated_at TIMESTAMP
      `);
      
      await this.pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS is_voicemail BOOLEAN DEFAULT false,
        ADD COLUMN IF NOT EXISTS voicemail_confidence DECIMAL(3,2)
      `);
      
      // Create indexes for performance
      await this.pool.query(`
        CREATE INDEX IF NOT EXISTS idx_leads_ai_score 
        ON leads(ai_score DESC, score_updated_at)
      `);
      
      await this.pool.query(`
        CREATE INDEX IF NOT EXISTS idx_calls_voicemail 
        ON calls(is_voicemail, voicemail_confidence)
      `);
      
      console.log('AI tables initialized successfully');
      
    } catch (error) {
      console.error('Error initializing AI tables:', error);
      throw error;
    }
  }
}

module.exports = AIService;

