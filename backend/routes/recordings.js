const express = require('express');
const router = express.Router();
const CallRecordingService = require('../services/callRecordingService');

const recordingService = new CallRecordingService();

// Start recording for a call
router.post('/start/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    const { phoneNumber } = req.body;
    
    const result = await recordingService.startRecording(callId, phoneNumber);
    res.json(result);
  } catch (error) {
    console.error('Error starting recording:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stop recording for a call
router.post('/stop/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    
    const result = await recordingService.stopRecording(callId);
    res.json(result);
  } catch (error) {
    console.error('Error stopping recording:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all recordings with filters
router.get('/', async (req, res) => {
  try {
    const filters = {
      campaignId: req.query.campaignId,
      agentId: req.query.agentId,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      limit: parseInt(req.query.limit) || 50
    };
    
    const recordings = await recordingService.getRecordings(filters);
    res.json(recordings);
  } catch (error) {
    console.error('Error fetching recordings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download recording file
router.get('/download/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    
    const fileInfo = await recordingService.getRecordingFile(callId);
    
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', `attachment; filename="${fileInfo.filename}"`);
    res.setHeader('Content-Length', fileInfo.size);
    
    const fs = require('fs');
    const fileStream = fs.createReadStream(fileInfo.path);
    fileStream.pipe(res);
    
  } catch (error) {
    console.error('Error downloading recording:', error);
    res.status(404).json({ error: error.message });
  }
});

// Delete recording
router.delete('/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    
    const result = await recordingService.deleteRecording(callId);
    res.json(result);
  } catch (error) {
    console.error('Error deleting recording:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get recording statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await recordingService.getRecordingStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching recording stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cleanup old recordings
router.post('/cleanup', async (req, res) => {
  try {
    const { daysOld = 30 } = req.body;
    
    const result = await recordingService.cleanupOldRecordings(daysOld);
    res.json(result);
  } catch (error) {
    console.error('Error cleaning up recordings:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

