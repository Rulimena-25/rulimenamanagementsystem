const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const UploadService = require("../services/uploadService");
const CampaignDistributionService = require("../services/campaignDistributionService");

const uploadService = new UploadService();
const campaignDistributionService = require("../services/campaignDistributionService");

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.csv', '.xlsx', '.xls'];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(fileExtension)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only CSV, XLS, and XLSX files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Upload and process leads file
router.post('/leads', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const { campaignId } = req.body;
    if (!campaignId) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Campaign ID is required' });
    }
    
    // Validate campaign exists
    const { pool } = req.app.locals;
    const campaignCheck = await pool.query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignCheck.rows.length === 0) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    // Process the file
    const { leads, totalRows, processedRows } = await uploadService.processFile(req.file.path, campaignId);

    // Distribute leads to agents
    const distributionResult = await campaignDistributionService.distributeLeadsToAgents(campaignId, leads);
    
    res.json({
      success: true,
      message: 'File processed and leads distributed successfully',
      data: {
        totalRows,
        processedRows,
        distributedCount: distributionResult.distributed_count,
        distributions: distributionResult.distributions
      }
    });
    
  } catch (error) {
    console.error('Error processing upload:', error);
    
    // Clean up file if it still exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ 
      error: error.message || 'Error processing file'
    });
  }
});

// Validate file before upload
router.post('/validate', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    const validation = await uploadService.validateFile(req.file.path);
    
    // Clean up file after validation
    fs.unlinkSync(req.file.path);
    
    res.json({
      success: true,
      validation: validation
    });
    
  } catch (error) {
    console.error('Error validating file:', error);
    
    // Clean up file
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(400).json({ 
      error: error.message || 'File validation failed'
    });
  }
});

// Get upload history
router.get('/history', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const history = await uploadService.getUploadHistory(parseInt(limit));
    
    res.json(history);
  } catch (error) {
    console.error('Error fetching upload history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get upload statistics
router.get('/stats', async (req, res) => {
  try {
    const { pool } = req.app.locals;
    const { campaignId } = req.query;
    
    let whereClause = '';
    const params = [];
    
    if (campaignId) {
      whereClause = 'WHERE campaign_id = $1';
      params.push(campaignId);
    }
    
    const statsQuery = `
      SELECT 
        COUNT(*) as total_leads,
        COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
        COUNT(CASE WHEN status = 'contacted' THEN 1 END) as contacted_leads,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_leads,
        COUNT(CASE WHEN status = 'invalid' THEN 1 END) as invalid_leads,
        COUNT(CASE WHEN phone_number IS NOT NULL THEN 1 END) as leads_with_phone,
        COUNT(DISTINCT customer_id) as unique_customers
      FROM leads 
      ${whereClause}
    `;
    
    const result = await pool.query(statsQuery, params);
    const stats = result.rows[0];
    
    res.json({
      total_leads: parseInt(stats.total_leads),
      new_leads: parseInt(stats.new_leads),
      contacted_leads: parseInt(stats.contacted_leads),
      completed_leads: parseInt(stats.completed_leads),
      invalid_leads: parseInt(stats.invalid_leads),
      leads_with_phone: parseInt(stats.leads_with_phone),
      unique_customers: parseInt(stats.unique_customers),
      phone_coverage: stats.total_leads > 0 
        ? ((stats.leads_with_phone / stats.total_leads) * 100).toFixed(2)
        : 0
    });
    
  } catch (error) {
    console.error('Error fetching upload stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download sample template
router.get('/template/:format', (req, res) => {
  try {
    const { format } = req.params;
    
    if (!['csv', 'xlsx'].includes(format)) {
      return res.status(400).json({ error: 'Invalid format. Use csv or xlsx.' });
    }
    
    const sampleData = [
      {
        'AgentID': 'AGENT001',
        'CustomerID': 'CUST001',
        'ProductID': 'PROD001',
        'Phone Number 1': '08123456789',
        'Phone Number 2': '08987654321',
        'Customer Name': 'John Doe',
        'Email': 'john@example.com',
        'Address': 'Jakarta, Indonesia'
      },
      {
        'AgentID': 'AGENT002',
        'CustomerID': 'CUST002',
        'ProductID': 'PROD002',
        'Phone Number 1': '08111222333',
        'Phone Number 2': '',
        'Customer Name': 'Jane Smith',
        'Email': 'jane@example.com',
        'Address': 'Bandung, Indonesia'
      }
    ];
    
    if (format === 'csv') {
      const headers = Object.keys(sampleData[0]);
      let csvContent = headers.join(',') + '\n';
      
      sampleData.forEach(row => {
        const values = headers.map(header => `"${row[header] || ''}"`);
        csvContent += values.join(',') + '\n';
      });
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=leads_template.csv');
      res.send(csvContent);
      
    } else if (format === 'xlsx') {
      const XLSX = require('xlsx');
      const ws = XLSX.utils.json_to_sheet(sampleData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Leads');
      
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=leads_template.xlsx');
      res.send(buffer);
    }
    
  } catch (error) {
    console.error('Error generating template:', error);
    res.status(500).json({ error: 'Error generating template' });
  }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }
  }
  
  res.status(400).json({ error: error.message });
});

module.exports = router;

