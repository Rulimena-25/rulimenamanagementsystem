const express = require('express');
const router = express.Router();
const RetryService = require('../services/retryService');

const retryService = new RetryService();

// Initialize retry table on startup
retryService.initializeRetryTable().catch(console.error);

// Schedule a retry for a lead
router.post('/schedule', async (req, res) => {
  try {
    const { leadId, callStatus, customDelay } = req.body;
    
    if (!leadId || !callStatus) {
      return res.status(400).json({ error: 'Lead ID and call status are required' });
    }
    
    const result = await retryService.scheduleRetry(leadId, callStatus, customDelay);
    res.json(result);
  } catch (error) {
    console.error('Error scheduling retry:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get due retries
router.get('/due', async (req, res) => {
  try {
    const { campaignId } = req.query;
    
    const dueRetries = await retryService.getDueRetries(campaignId);
    res.json(dueRetries);
  } catch (error) {
    console.error('Error fetching due retries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Execute a specific retry
router.post('/execute/:retryId', async (req, res) => {
  try {
    const { retryId } = req.params;
    
    const result = await retryService.executeRetry(retryId);
    res.json(result);
  } catch (error) {
    console.error('Error executing retry:', error);
    res.status(500).json({ error: error.message });
  }
});

// Process all scheduled retries
router.post('/process', async (req, res) => {
  try {
    const { campaignId } = req.body;
    
    const result = await retryService.processScheduledRetries(campaignId);
    res.json(result);
  } catch (error) {
    console.error('Error processing retries:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get retry statistics
router.get('/stats', async (req, res) => {
  try {
    const { campaignId } = req.query;
    
    const stats = await retryService.getRetryStats(campaignId);
    res.json(stats);
  } catch (error) {
    console.error('Error fetching retry stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get retry rules
router.get('/rules', async (req, res) => {
  try {
    const rules = await retryService.getRetryRules();
    res.json(rules);
  } catch (error) {
    console.error('Error fetching retry rules:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update retry rules
router.put('/rules', async (req, res) => {
  try {
    const newRules = req.body;
    
    const result = await retryService.updateRetryRules(newRules);
    res.json(result);
  } catch (error) {
    console.error('Error updating retry rules:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get retry history for a specific lead
router.get('/history/:leadId', async (req, res) => {
  try {
    const { leadId } = req.params;
    
    const history = await retryService.getLeadRetryHistory(leadId);
    res.json(history);
  } catch (error) {
    console.error('Error fetching retry history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

