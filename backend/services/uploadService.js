const XLSX = require('xlsx');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

class UploadService {
  constructor() {
    this.pool = new Pool({
      user: 'rmsuser',
      host: 'localhost',
      database: 'rmsdb',
      password: 'rmspassword',
      port: 5432,
    });
    
    // Phone number patterns to detect
    this.phonePatterns = [
      /phone.*number.*\d+/i,
      /contact.*phone.*\d+/i,
      /other.*phone.*\d+/i,
      /mobile.*\d+/i,
      /telephone.*\d+/i,
      /phone.*\d+/i,
      /hp.*\d+/i,
      /telp.*\d+/i,
      /nomor.*\d+/i
    ];
  }

  async processFile(filePath, campaignId) {
    const fileExtension = path.extname(filePath).toLowerCase();
    let data = [];

    try {
      if (fileExtension === '.csv') {
        data = await this.parseCSV(filePath);
      } else if (fileExtension === '.xlsx' || fileExtension === '.xls') {
        data = await this.parseExcel(filePath);
      } else {
        throw new Error('Unsupported file format. Please use CSV, XLS, or XLSX files.');
      }

      // Auto-detect phone number columns
      const phoneColumns = this.detectPhoneColumns(data);
      
      // Process and normalize data
      const processedData = this.processLeadsData(data, phoneColumns, campaignId);
      
      // Return processed data for distribution
      return {
        success: true,
        totalRows: data.length,
        processedRows: processedData.length,
        leads: processedData,
        phoneColumns: phoneColumns,
      };
      
    } catch (error) {
      throw error;
    } finally {
      // Ensure file is always cleaned up after processing
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }

  async parseCSV(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => results.push(data))
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }

  async parseExcel(filePath) {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0]; // Use first sheet
    const worksheet = workbook.Sheets[sheetName];
    return XLSX.utils.sheet_to_json(worksheet);
  }

  detectPhoneColumns(data) {
    if (data.length === 0) return [];
    
    const headers = Object.keys(data[0]);
    const phoneColumns = [];
    
    headers.forEach(header => {
      // Check if header matches phone patterns
      const isPhoneColumn = this.phonePatterns.some(pattern => 
        pattern.test(header)
      );
      
      if (isPhoneColumn) {
        phoneColumns.push(header);
        return;
      }
      
      // Check if column contains phone-like data
      const sampleValues = data.slice(0, 10).map(row => row[header]);
      const phoneValueCount = sampleValues.filter(value => 
        this.isPhoneNumber(value)
      ).length;
      
      if (phoneValueCount >= 5) { // At least 50% of sample values look like phone numbers
        phoneColumns.push(header);
      }
    });
    
    return phoneColumns;
  }

  isPhoneNumber(value) {
    if (!value) return false;
    
    const cleanValue = value.toString().replace(/\D/g, ''); // Remove non-digits
    
    // Indonesian phone number patterns
    return (
      cleanValue.length >= 10 && 
      cleanValue.length <= 15 &&
      (
        cleanValue.startsWith('08') ||  // 08xxx
        cleanValue.startsWith('628') || // 628xxx (international format)
        cleanValue.startsWith('62') ||  // 62xxx
        cleanValue.startsWith('021') || // Jakarta landline
        cleanValue.startsWith('022') || // Bandung landline
        cleanValue.startsWith('031')    // Surabaya landline
      )
    );
  }

  normalizePhoneNumber(phoneNumber) {
    if (!phoneNumber) return null;
    
    let cleaned = phoneNumber.toString().replace(/\D/g, ''); // Remove non-digits
    
    // Convert to international format (628xxx)
    if (cleaned.startsWith('08')) {
      cleaned = '628' + cleaned.substring(2);
    } else if (cleaned.startsWith('8') && cleaned.length >= 10) {
      cleaned = '628' + cleaned.substring(1);
    } else if (cleaned.startsWith('62') && !cleaned.startsWith('628')) {
      // Already in international format but not mobile
      return cleaned;
    } else if (!cleaned.startsWith('62')) {
      // Assume it's a local number, add country code
      cleaned = '62' + cleaned;
    }
    
    return cleaned;
  }

  processLeadsData(data, phoneColumns, campaignId) {
    const processedLeads = [];
    
    data.forEach((row, index) => {
      try {
        // Extract required fields
        const agentId = row.AgentID || row.agentid || row.agent_id || null;
        const customerId = row.CustomerID || row.customerid || row.customer_id || `CUST_${Date.now()}_${index}`;
        const productId = row.ProductID || row.productid || row.product_id || 'DEFAULT';
        
        // Extract phone numbers
        const phoneNumbers = [];
        phoneColumns.forEach(column => {
          const phoneValue = row[column];
          if (phoneValue) {
            const normalized = this.normalizePhoneNumber(phoneValue);
            if (normalized && !phoneNumbers.includes(normalized)) {
              phoneNumbers.push(normalized);
            }
          }
        });
        
        // Create lead entries for each phone number
        phoneNumbers.forEach((phoneNumber, phoneIndex) => {
          const lead = {
            campaign_id: campaignId,
            customer_id: customerId,
            product_id: productId,
            phone_number: phoneNumber,
            phone_number_2: phoneNumbers[phoneIndex + 1] || null,
            status: 'new',
            priority: 1,
            raw_data: JSON.stringify(row) // Store original row data
          };
          
          processedLeads.push(lead);
        });
        
        // If no phone numbers found, still create a lead entry
        if (phoneNumbers.length === 0) {
          const lead = {
            campaign_id: campaignId,
            customer_id: customerId,
            product_id: productId,
            phone_number: null,
            phone_number_2: null,
            status: 'invalid',
            priority: 0,
            raw_data: JSON.stringify(row)
          };
          
          processedLeads.push(lead);
        }
        
      } catch (error) {
        console.error(`Error processing row ${index}:`, error);
      }
    });
    
    return processedLeads;
  }

  async insertLeads(leads) {
    let insertedCount = 0;
    let duplicates = 0;
    let errors = [];
    
    for (const lead of leads) {
      try {
        // Check for duplicates
        const duplicateCheck = await this.pool.query(
          'SELECT id FROM leads WHERE campaign_id = $1 AND phone_number = $2',
          [lead.campaign_id, lead.phone_number]
        );
        
        if (duplicateCheck.rows.length > 0) {
          duplicates++;
          continue;
        }
        
        // Insert lead
        const insertQuery = `
          INSERT INTO leads (
            campaign_id, customer_id, product_id, phone_number, 
            phone_number_2, status, priority, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `;
        
        await this.pool.query(insertQuery, [
          lead.campaign_id,
          lead.customer_id,
          lead.product_id,
          lead.phone_number,
          lead.phone_number_2,
          lead.status,
          lead.priority
        ]);
        
        insertedCount++;
        
      } catch (error) {
        errors.push({
          lead: lead,
          error: error.message
        });
      }
    }
    
    return {
      insertedCount,
      duplicates,
      errors
    };
  }

  async getUploadHistory(limit = 50) {
    const query = `
      SELECT 
        campaign_id,
        COUNT(*) as total_leads,
        COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
        COUNT(CASE WHEN status = 'invalid' THEN 1 END) as invalid_leads,
        MIN(created_at) as upload_date
      FROM leads 
      GROUP BY campaign_id, DATE(created_at)
      ORDER BY upload_date DESC
      LIMIT $1
    `;
    
    const result = await this.pool.query(query, [limit]);
    return result.rows;
  }

  async validateFile(filePath) {
    const fileExtension = path.extname(filePath).toLowerCase();
    const fileSize = fs.statSync(filePath).size;
    
    // Check file extension
    if (!['.csv', '.xlsx', '.xls'].includes(fileExtension)) {
      throw new Error('Invalid file format. Only CSV, XLS, and XLSX files are supported.');
    }
    
    // Check file size (max 10MB)
    if (fileSize > 10 * 1024 * 1024) {
      throw new Error('File size too large. Maximum size is 10MB.');
    }
    
    // Try to parse a few rows to validate structure
    let sampleData = [];
    try {
      if (fileExtension === '.csv') {
        sampleData = await this.parseCSV(filePath);
      } else {
        sampleData = await this.parseExcel(filePath);
      }
    } catch (error) {
      throw new Error('Invalid file format or corrupted file.');
    }
    
    if (sampleData.length === 0) {
      throw new Error('File is empty or has no valid data.');
    }
    
    // Check for required columns (at least one should exist)
    const headers = Object.keys(sampleData[0]);
    const hasRequiredFields = headers.some(header => 
      ['agentid', 'agent_id', 'customerid', 'customer_id', 'productid', 'product_id'].includes(header.toLowerCase())
    );
    
    if (!hasRequiredFields) {
      console.warn('No standard required fields found, but proceeding with upload...');
    }
    
    return {
      valid: true,
      rowCount: sampleData.length,
      headers: headers,
      phoneColumns: this.detectPhoneColumns(sampleData.slice(0, 10))
    };
  }
}

module.exports = UploadService;

