const express = require('express');
const router = express.Router();
const AIService = require('../services/aiService');

const aiService = new AIService();

// Initialize AI tables on startup
aiService.initializeAITables().catch(console.error);

// Calculate lead score for a specific lead
router.post('/score/:leadId', async (req, res) => {
  try {
    const { leadId } = req.params;
    
    const result = await aiService.calculateLeadScore(leadId);
    res.json(result);
  } catch (error) {
    console.error('Error calculating lead score:', error);
    res.status(500).json({ error: error.message });
  }
});

// Batch calculate lead scores
router.post('/score/batch', async (req, res) => {
  try {
    const { campaignId, limit = 100 } = req.body;
    
    const result = await aiService.batchCalculateLeadScores(campaignId, limit);
    res.json(result);
  } catch (error) {
    console.error('Error in batch lead scoring:', error);
    res.status(500).json({ error: error.message });
  }
});

// Detect voicemail for a call
router.post('/voicemail/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    const { audioData } = req.body;
    
    const result = await aiService.detectVoicemail(callId, audioData);
    res.json(result);
  } catch (error) {
    console.error('Error detecting voicemail:', error);
    res.status(500).json({ error: error.message });
  }
});

// Optimize call timing for a campaign
router.get('/optimize/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    const result = await aiService.optimizeCallTiming(campaignId);
    res.json(result);
  } catch (error) {
    console.error('Error optimizing call timing:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get AI statistics
router.get('/stats', async (req, res) => {
  try {
    const { campaignId } = req.query;
    
    const stats = await aiService.getAIStats(campaignId);
    res.json(stats);
  } catch (error) {
    console.error('Error fetching AI stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leads sorted by AI score
router.get('/leads/prioritized', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, limit = 50 } = req.query;
    
    let query = `
      SELECT l.*, c.name as campaign_name
      FROM leads l
      LEFT JOIN campaigns c ON l.campaign_id = c.id
      WHERE l.ai_score IS NOT NULL
    `;
    
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      query += ` AND l.campaign_id = $${params.length}`;
    }
    
    params.push(limit);
    query += ` ORDER BY l.ai_score DESC, l.score_updated_at DESC LIMIT $${params.length}`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching prioritized leads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get voicemail calls
router.get('/voicemails', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId, limit = 50 } = req.query;
    
    let query = `
      SELECT c.*, l.customer_id, l.phone_number, a.name as agent_name
      FROM calls c
      LEFT JOIN leads l ON c.lead_id = l.id
      LEFT JOIN agents a ON c.agent_id = a.id
      WHERE c.is_voicemail = true
    `;
    
    const params = [];
    
    if (campaignId) {
      params.push(campaignId);
      query += ` AND l.campaign_id = $${params.length}`;
    }
    
    params.push(limit);
    query += ` ORDER BY c.voicemail_confidence DESC, c.created_at DESC LIMIT $${params.length}`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching voicemail calls:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update AI scoring weights
router.put('/scoring/weights', async (req, res) => {
  try {
    const { weights } = req.body;
    
    // Validate weights
    const requiredWeights = ['callHistory', 'timeOfDay', 'dayOfWeek', 'previousOutcome', 'leadAge'];
    for (const weight of requiredWeights) {
      if (typeof weights[weight] !== 'number' || weights[weight] < 0 || weights[weight] > 1) {
        return res.status(400).json({ 
          error: `Invalid weight for ${weight}. Must be a number between 0 and 1.` 
        });
      }
    }
    
    // Check if weights sum to approximately 1
    const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    if (Math.abs(totalWeight - 1) > 0.01) {
      return res.status(400).json({ 
        error: 'Weights must sum to 1.0' 
      });
    }
    
    // Update weights
    aiService.scoringWeights = weights;
    
    res.json({
      success: true,
      weights: aiService.scoringWeights
    });
  } catch (error) {
    console.error('Error updating scoring weights:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get current scoring weights
router.get('/scoring/weights', async (req, res) => {
  try {
    res.json({
      weights: aiService.scoringWeights,
      optimalTimes: aiService.optimalTimes
    });
  } catch (error) {
    console.error('Error fetching scoring weights:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// AI-powered lead recommendations
router.get('/recommendations/:campaignId', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId } = req.params;
    const { limit = 20 } = req.query;
    
    // Get current time factors
    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay();
    
    // Get leads with AI scores and apply time-based boosting
    const query = `
      SELECT 
        l.*,
        c.name as campaign_name,
        CASE 
          WHEN $2 BETWEEN 9 AND 17 AND $3 BETWEEN 1 AND 5 THEN l.ai_score * 1.2
          WHEN $2 BETWEEN 8 AND 18 THEN l.ai_score * 1.1
          ELSE l.ai_score * 0.8
        END as boosted_score,
        (
          SELECT COUNT(*) FROM calls 
          WHERE lead_id = l.id 
          AND DATE(created_at) = CURRENT_DATE
        ) as calls_today
      FROM leads l
      LEFT JOIN campaigns c ON l.campaign_id = c.id
      WHERE l.campaign_id = $1 
      AND l.status IN ('new', 'callback')
      AND l.ai_score IS NOT NULL
      AND (
        SELECT COUNT(*) FROM calls 
        WHERE lead_id = l.id 
        AND DATE(created_at) = CURRENT_DATE
      ) < 3
      ORDER BY boosted_score DESC, l.priority DESC
      LIMIT $4
    `;
    
    const result = await pool.query(query, [campaignId, hour, dayOfWeek, limit]);
    
    res.json({
      recommendations: result.rows,
      currentTime: {
        hour: hour,
        dayOfWeek: dayOfWeek,
        isOptimalTime: hour >= 9 && hour <= 17 && dayOfWeek >= 1 && dayOfWeek <= 5
      }
    });
  } catch (error) {
    console.error('Error getting AI recommendations:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

