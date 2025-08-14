const express = require("express");
const { Pool } = require("pg");
const redis = require("redis");
const cors = require("cors");

const app = express();
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// PostgreSQL Connection
const pool = new Pool({
  user: 'rmsuser',
  host: 'localhost',
  database: 'rmsdb',
  password: 'rmspassword',
  port: 5432,
});

// Make pool available to routes
app.locals.pool = pool;

// Redis Client
const redisClient = redis.createClient();

redisClient.on('connect', () => {
  console.log('Connected to Redis!');
});

redisClient.on('error', (err) => {
  console.error('Redis error:', err);
});

// Import Routes
const authRoutes = require('./routes/auth');
const leadsRoutes = require('./routes/leads');
const campaignsRoutes = require('./routes/campaigns');
const agentsRoutes = require('./routes/agents');
const dialerRoutes = require('./routes/dialer');
const uploadRoutes = require('./routes/upload');
const recordingsRoutes = require('./routes/recordings');
const retryRoutes = require('./routes/retry');
const aiRoutes = require('./routes/ai');
const advancedDialerRoutes = require('./routes/advancedDialer');
const analyticsRoutes = require("./routes/analytics");
const sipSettingsRoutes = require("./routes/sipSettings");

// Use Routes
app.use('/api/auth', authRoutes); // Auth routes should be accessible
app.use('/api/leads', leadsRoutes);
app.use('/api/campaigns', campaignsRoutes);
app.use('/api/agents', agentsRoutes);
app.use('/api/dialer', dialerRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/recordings', recordingsRoutes);
app.use('/api/retry', retryRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/advanced-dialer', advancedDialerRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/sip-settings", sipSettingsRoutes);

// Basic Route
app.get('/', (req, res) => {
  res.json({
    message: 'RMS.io Smart Progressive Dialing CRM System API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: [
      'POST /api/auth/init - Initialize default users',
      'POST /api/auth/login - User login',
      'GET /api/campaigns - Get campaigns',
      'GET /api/leads - Get leads',
      'GET /api/agents - Get agents',
      'GET /api/dialer/status - Get dialer status',
      'POST /api/upload - Upload data',
      'GET /api/recordings - Get recordings',
      'GET /api/analytics/dashboard - Get analytics'
    ]
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`RMS.io API Server running on port ${PORT}`);
  console.log('Available endpoints:');
  console.log('- GET  / (Health check)');
  console.log('- POST /api/auth/init (Initialize default users)');
  console.log('- POST /api/auth/login (User login)');
  console.log('- GET  /api/campaigns (Get campaigns)');
  console.log('- GET  /api/leads (Get leads)');
  console.log('- GET  /api/agents (Get agents)');
});








