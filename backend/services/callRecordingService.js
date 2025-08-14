const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

class CallRecordingService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    this.recordingsDir = path.join(__dirname, '../recordings');
    this.ensureRecordingsDirectory();
  }

  ensureRecordingsDirectory() {
    if (!fs.existsSync(this.recordingsDir)) {
      fs.mkdirSync(this.recordingsDir, { recursive: true });
    }
  }

  async startRecording(callId, phoneNumber) {
    try {
      // Generate recording filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `call_${callId}_${phoneNumber}_${timestamp}.wav`;
      const recordingPath = path.join(this.recordingsDir, filename);
      
      // Update call record with recording path
      await this.pool.query(
        'UPDATE calls SET recording_path = $1 WHERE id = $2',
        [recordingPath, callId]
      );
      
      // In a real implementation, this would interface with Asterisk
      // to start recording the call. For now, we'll simulate it.
      console.log(`Recording started for call ${callId}: ${recordingPath}`);
      
      // Simulate recording file creation
      setTimeout(() => {
        this.simulateRecordingFile(recordingPath);
      }, 1000);
      
      return {
        callId,
        recordingPath,
        status: 'recording'
      };
      
    } catch (error) {
      console.error('Error starting recording:', error);
      throw error;
    }
  }

  async stopRecording(callId) {
    try {
      // Get call record
      const callResult = await this.pool.query(
        'SELECT * FROM calls WHERE id = $1',
        [callId]
      );
      
      if (callResult.rows.length === 0) {
        throw new Error('Call not found');
      }
      
      const call = callResult.rows[0];
      
      // In a real implementation, this would stop the Asterisk recording
      console.log(`Recording stopped for call ${callId}`);
      
      // Update call status
      await this.pool.query(
        'UPDATE calls SET status = $1 WHERE id = $2',
        ['recorded', callId]
      );
      
      return {
        callId,
        recordingPath: call.recording_path,
        status: 'completed'
      };
      
    } catch (error) {
      console.error('Error stopping recording:', error);
      throw error;
    }
  }

  simulateRecordingFile(recordingPath) {
    // Create a dummy recording file for demonstration
    const dummyContent = 'DUMMY_AUDIO_DATA_' + Date.now();
    fs.writeFileSync(recordingPath, dummyContent);
    console.log(`Recording file created: ${recordingPath}`);
  }

  async getRecordings(filters = {}) {
    try {
      let query = `
        SELECT c.*, l.customer_id, l.phone_number, a.name as agent_name
        FROM calls c
        LEFT JOIN leads l ON c.lead_id = l.id
        LEFT JOIN agents a ON c.agent_id = a.id
        WHERE c.recording_path IS NOT NULL
      `;
      
      const params = [];
      
      if (filters.campaignId) {
        params.push(filters.campaignId);
        query += ` AND l.campaign_id = $${params.length}`;
      }
      
      if (filters.agentId) {
        params.push(filters.agentId);
        query += ` AND c.agent_id = $${params.length}`;
      }
      
      if (filters.dateFrom) {
        params.push(filters.dateFrom);
        query += ` AND DATE(c.created_at) >= $${params.length}`;
      }
      
      if (filters.dateTo) {
        params.push(filters.dateTo);
        query += ` AND DATE(c.created_at) <= $${params.length}`;
      }
      
      query += ` ORDER BY c.created_at DESC LIMIT ${filters.limit || 50}`;
      
      const result = await this.pool.query(query, params);
      
      // Add file existence check
      const recordings = result.rows.map(record => ({
        ...record,
        file_exists: fs.existsSync(record.recording_path),
        file_size: fs.existsSync(record.recording_path) 
          ? fs.statSync(record.recording_path).size 
          : 0
      }));
      
      return recordings;
      
    } catch (error) {
      console.error('Error fetching recordings:', error);
      throw error;
    }
  }

  async getRecordingFile(callId) {
    try {
      const result = await this.pool.query(
        'SELECT recording_path FROM calls WHERE id = $1',
        [callId]
      );
      
      if (result.rows.length === 0) {
        throw new Error('Call not found');
      }
      
      const recordingPath = result.rows[0].recording_path;
      
      if (!recordingPath || !fs.existsSync(recordingPath)) {
        throw new Error('Recording file not found');
      }
      
      return {
        path: recordingPath,
        filename: path.basename(recordingPath),
        size: fs.statSync(recordingPath).size
      };
      
    } catch (error) {
      console.error('Error getting recording file:', error);
      throw error;
    }
  }

  async deleteRecording(callId) {
    try {
      const result = await this.pool.query(
        'SELECT recording_path FROM calls WHERE id = $1',
        [callId]
      );
      
      if (result.rows.length === 0) {
        throw new Error('Call not found');
      }
      
      const recordingPath = result.rows[0].recording_path;
      
      // Delete file if exists
      if (recordingPath && fs.existsSync(recordingPath)) {
        fs.unlinkSync(recordingPath);
      }
      
      // Update database
      await this.pool.query(
        'UPDATE calls SET recording_path = NULL WHERE id = $1',
        [callId]
      );
      
      return { success: true, message: 'Recording deleted' };
      
    } catch (error) {
      console.error('Error deleting recording:', error);
      throw error;
    }
  }

  async getRecordingStats() {
    try {
      const statsQuery = `
        SELECT 
          COUNT(*) as total_recordings,
          COUNT(CASE WHEN DATE(created_at) = CURRENT_DATE THEN 1 END) as today_recordings,
          SUM(duration) as total_duration,
          AVG(duration) as avg_duration
        FROM calls 
        WHERE recording_path IS NOT NULL
      `;
      
      const result = await this.pool.query(statsQuery);
      const stats = result.rows[0];
      
      // Calculate total file size
      const recordings = await this.getRecordings({ limit: 1000 });
      const totalSize = recordings.reduce((sum, record) => sum + (record.file_size || 0), 0);
      
      return {
        total_recordings: parseInt(stats.total_recordings),
        today_recordings: parseInt(stats.today_recordings),
        total_duration: parseInt(stats.total_duration) || 0,
        avg_duration: parseFloat(stats.avg_duration) || 0,
        total_file_size: totalSize,
        storage_used_mb: (totalSize / (1024 * 1024)).toFixed(2)
      };
      
    } catch (error) {
      console.error('Error getting recording stats:', error);
      throw error;
    }
  }

  async cleanupOldRecordings(daysOld = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);
      
      const oldRecordings = await this.pool.query(
        'SELECT id, recording_path FROM calls WHERE recording_path IS NOT NULL AND created_at < $1',
        [cutoffDate]
      );
      
      let deletedCount = 0;
      let freedSpace = 0;
      
      for (const record of oldRecordings.rows) {
        try {
          if (fs.existsSync(record.recording_path)) {
            const fileSize = fs.statSync(record.recording_path).size;
            fs.unlinkSync(record.recording_path);
            freedSpace += fileSize;
          }
          
          await this.pool.query(
            'UPDATE calls SET recording_path = NULL WHERE id = $1',
            [record.id]
          );
          
          deletedCount++;
        } catch (error) {
          console.error(`Error deleting recording ${record.id}:`, error);
        }
      }
      
      return {
        deleted_count: deletedCount,
        freed_space_mb: (freedSpace / (1024 * 1024)).toFixed(2)
      };
      
    } catch (error) {
      console.error('Error cleaning up recordings:', error);
      throw error;
    }
  }
}

module.exports = CallRecordingService;

