-- RMS.io Database Initialization Script

-- Create campaigns table
CREATE TABLE IF NOT EXISTS campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create agents table
CREATE TABLE IF NOT EXISTS agents (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  status VARCHAR(50) DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create leads table
CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  campaign_id INTEGER REFERENCES campaigns(id),
  customer_id VARCHAR(255) NOT NULL,
  product_id VARCHAR(255) NOT NULL,
  phone_number VARCHAR(20),
  phone_number_2 VARCHAR(20),
  status VARCHAR(50) DEFAULT 'new',
  priority INTEGER DEFAULT 1,
  ai_score DECIMAL(5,2),
  score_updated_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create calls table
CREATE TABLE IF NOT EXISTS calls (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id),
  agent_id INTEGER REFERENCES agents(id),
  phone_number VARCHAR(20) NOT NULL,
  status VARCHAR(50) DEFAULT 'initiated',
  duration INTEGER DEFAULT 0,
  recording_path VARCHAR(500),
  dialer_mode VARCHAR(20) DEFAULT 'progressive',
  is_voicemail BOOLEAN DEFAULT false,
  voicemail_confidence DECIMAL(3,2),
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create lead_retries table
CREATE TABLE IF NOT EXISTS lead_retries (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id),
  retry_count INTEGER NOT NULL,
  original_status VARCHAR(50) NOT NULL,
  scheduled_time TIMESTAMP NOT NULL,
  executed BOOLEAN DEFAULT false,
  executed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create dialer_sessions table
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
);

-- Create analytics table for reporting
CREATE TABLE IF NOT EXISTS analytics_daily (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL,
  campaign_id INTEGER REFERENCES campaigns(id),
  total_calls INTEGER DEFAULT 0,
  answered_calls INTEGER DEFAULT 0,
  voicemail_calls INTEGER DEFAULT 0,
  no_answer_calls INTEGER DEFAULT 0,
  busy_calls INTEGER DEFAULT 0,
  failed_calls INTEGER DEFAULT 0,
  total_duration INTEGER DEFAULT 0,
  avg_call_duration DECIMAL(5,2),
  answer_rate DECIMAL(5,2),
  agent_utilization DECIMAL(5,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(date, campaign_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_campaign_status ON leads(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_ai_score ON leads(ai_score DESC, score_updated_at);
CREATE INDEX IF NOT EXISTS idx_calls_lead_agent ON calls(lead_id, agent_id);
CREATE INDEX IF NOT EXISTS idx_calls_dialer_mode ON calls(dialer_mode, created_at);
CREATE INDEX IF NOT EXISTS idx_calls_voicemail ON calls(is_voicemail, voicemail_confidence);
CREATE INDEX IF NOT EXISTS idx_lead_retries_scheduled ON lead_retries(scheduled_time, executed);
CREATE INDEX IF NOT EXISTS idx_analytics_date_campaign ON analytics_daily(date, campaign_id);

-- Insert sample data
INSERT INTO campaigns (name, status) VALUES 
  ('Sample Campaign 1', 'active'),
  ('Sample Campaign 2', 'paused'),
  ('Demo Campaign', 'active')
ON CONFLICT DO NOTHING;

INSERT INTO agents (name, email, status) VALUES 
  ('Agent Smith', 'agent1@rms.io', 'available'),
  ('Agent Johnson', 'agent2@rms.io', 'available'),
  ('Agent Brown', 'agent3@rms.io', 'offline'),
  ('Agent Davis', 'agent4@rms.io', 'available'),
  ('Agent Wilson', 'agent5@rms.io', 'available')
ON CONFLICT DO NOTHING;

-- Insert sample leads
INSERT INTO leads (campaign_id, customer_id, product_id, phone_number, phone_number_2, status, priority) VALUES 
  (1, 'CUST001', 'PROD001', '628123456789', '628123456790', 'new', 1),
  (1, 'CUST002', 'PROD001', '628123456791', '628123456792', 'new', 2),
  (1, 'CUST003', 'PROD002', '628123456793', '628123456794', 'callback', 1),
  (2, 'CUST004', 'PROD001', '628123456795', '628123456796', 'new', 1),
  (2, 'CUST005', 'PROD003', '628123456797', '628123456798', 'contacted', 3),
  (3, 'CUST006', 'PROD001', '628123456799', '628123456800', 'new', 1),
  (3, 'CUST007', 'PROD002', '628123456801', '628123456802', 'new', 2),
  (3, 'CUST008', 'PROD003', '628123456803', '628123456804', 'callback', 1)
ON CONFLICT DO NOTHING;

-- Create function to update analytics daily
CREATE OR REPLACE FUNCTION update_daily_analytics()
RETURNS void AS $$
BEGIN
  INSERT INTO analytics_daily (
    date, 
    campaign_id, 
    total_calls, 
    answered_calls, 
    voicemail_calls, 
    no_answer_calls, 
    busy_calls, 
    failed_calls, 
    total_duration, 
    avg_call_duration, 
    answer_rate
  )
  SELECT 
    DATE(c.created_at) as date,
    l.campaign_id,
    COUNT(*) as total_calls,
    COUNT(CASE WHEN c.status = 'answered' THEN 1 END) as answered_calls,
    COUNT(CASE WHEN c.status = 'voicemail' THEN 1 END) as voicemail_calls,
    COUNT(CASE WHEN c.status = 'no_answer' THEN 1 END) as no_answer_calls,
    COUNT(CASE WHEN c.status = 'busy' THEN 1 END) as busy_calls,
    COUNT(CASE WHEN c.status = 'failed' THEN 1 END) as failed_calls,
    SUM(c.duration) as total_duration,
    AVG(c.duration) as avg_call_duration,
    CASE 
      WHEN COUNT(*) > 0 THEN (COUNT(CASE WHEN c.status = 'answered' THEN 1 END)::DECIMAL / COUNT(*)) * 100
      ELSE 0 
    END as answer_rate
  FROM calls c
  JOIN leads l ON c.lead_id = l.id
  WHERE DATE(c.created_at) = CURRENT_DATE - INTERVAL '1 day'
  GROUP BY DATE(c.created_at), l.campaign_id
  ON CONFLICT (date, campaign_id) 
  DO UPDATE SET
    total_calls = EXCLUDED.total_calls,
    answered_calls = EXCLUDED.answered_calls,
    voicemail_calls = EXCLUDED.voicemail_calls,
    no_answer_calls = EXCLUDED.no_answer_calls,
    busy_calls = EXCLUDED.busy_calls,
    failed_calls = EXCLUDED.failed_calls,
    total_duration = EXCLUDED.total_duration,
    avg_call_duration = EXCLUDED.avg_call_duration,
    answer_rate = EXCLUDED.answer_rate;
END;
$$ LANGUAGE plpgsql;



-- Create sip_extensions table
CREATE TABLE IF NOT EXISTS sip_extensions (
  id SERIAL PRIMARY KEY,
  extension VARCHAR(255) UNIQUE NOT NULL,
  secret VARCHAR(255) NOT NULL,
  agent_id VARCHAR(255) NOT NULL,
  display_name VARCHAR(255),
  context VARCHAR(255) DEFAULT 'default',
  type VARCHAR(50) DEFAULT 'friend',
  host VARCHAR(50) DEFAULT 'dynamic',
  canreinvite VARCHAR(50) DEFAULT 'no',
  qualify VARCHAR(50) DEFAULT 'yes',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create sip_server_settings table
CREATE TABLE IF NOT EXISTS sip_server_settings (
  id SERIAL PRIMARY KEY,
  server_ip VARCHAR(255) NOT NULL,
  server_port VARCHAR(10) NOT NULL,
  domain VARCHAR(255),
  codec VARCHAR(50),
  dtmf_mode VARCHAR(50),
  nat VARCHAR(50),
  qualify VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default SIP server settings if not exists
INSERT INTO sip_server_settings (server_ip, server_port, domain, codec, dtmf_mode, nat, qualify) VALUES
('192.168.1.100', '5060', 'rms.local', 'ulaw', 'rfc2833', 'yes', 'yes')
ON CONFLICT DO NOTHING;


