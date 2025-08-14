#!/bin/bash

# RMS.io VPS Deployment Script
# This script sets up the complete RMS.io system on Ubuntu 22.04 VPS

set -e

echo "🚀 Starting RMS.io VPS Deployment..."

# Update system
echo "📦 Updating system packages..."
sudo apt-get update -y
sudo apt-get upgrade -y

# Install Node.js 20.x
echo "📦 Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
echo "📦 Installing PostgreSQL..."
sudo apt-get install -y postgresql postgresql-contrib

# Install Redis
echo "📦 Installing Redis..."
sudo apt-get install -y redis-server

# Install Asterisk
echo "📦 Installing Asterisk..."
sudo apt-get install -y asterisk

# Install Nginx
echo "📦 Installing Nginx..."
sudo apt-get install -y nginx

# Install PM2 for process management
echo "📦 Installing PM2..."
sudo npm install -g pm2

# Create application directory
echo "📁 Creating application directory..."
sudo mkdir -p /opt/rms-io
sudo chown $USER:$USER /opt/rms-io

# Copy application files (assuming they're in current directory)
echo "📁 Copying application files..."
cp -r . /opt/rms-io/

# Setup PostgreSQL
echo "🗄️ Setting up PostgreSQL..."
sudo -u postgres psql -c "CREATE USER rmsuser WITH PASSWORD 'rmspassword';"
sudo -u postgres psql -c "CREATE DATABASE rmsdb OWNER rmsuser;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE rmsdb TO rmsuser;"

# Initialize database schema
echo "🗄️ Initializing database schema..."
cd /opt/rms-io
PGPASSWORD=rmspassword psql -h localhost -U rmsuser -d rmsdb << 'EOF'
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

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_leads_campaign_status ON leads(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_calls_lead_agent ON calls(lead_id, agent_id);
CREATE INDEX IF NOT EXISTS idx_lead_retries_scheduled ON lead_retries(scheduled_time, executed);

-- Insert sample data
INSERT INTO campaigns (name, status) VALUES 
  ('Sample Campaign 1', 'active'),
  ('Sample Campaign 2', 'paused')
ON CONFLICT DO NOTHING;

INSERT INTO agents (name, email, status) VALUES 
  ('Agent Smith', 'agent1@rms.io', 'available'),
  ('Agent Johnson', 'agent2@rms.io', 'available'),
  ('Agent Brown', 'agent3@rms.io', 'offline')
ON CONFLICT DO NOTHING;
EOF

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd /opt/rms-io/backend
npm install

# Install frontend dependencies and build
echo "📦 Installing frontend dependencies..."
cd /opt/rms-io/frontend/rms-frontend
npm install
npm run build

# Configure Asterisk
echo "📞 Configuring Asterisk..."
sudo tee /etc/asterisk/sip.conf > /dev/null << 'EOF'
[general]
context=default
allowoverlap=no
udpbindaddr=0.0.0.0
tcpenable=no
tcpbindaddr=0.0.0.0
transport=udp
srvlookup=yes

[authentication]

[basic-options](!)
dtmfmode=rfc2833
context=from-office
type=friend

[natted-phone](!,basic-options)
directmedia=no
host=dynamic

[public-phone](!,basic-options)
directmedia=yes

[my-codecs](!)
disallow=all
allow=ilbc
allow=g729
allow=gsm
allow=g723
allow=ulaw

[ulaw-phone](!,basic-options,my-codecs)
disallow=all
allow=ulaw

[6001](ulaw-phone)
secret=verysecretpassword
host=dynamic

[6002](ulaw-phone)
secret=verysecretpassword
host=dynamic
EOF

sudo tee /etc/asterisk/extensions.conf > /dev/null << 'EOF'
[general]
static=yes
writeprotect=no
clearglobalvars=no

[globals]

[default]
exten => 6001,1,Dial(SIP/6001,20)
exten => 6001,n,Hangup()

exten => 6002,1,Dial(SIP/6002,20)
exten => 6002,n,Hangup()

exten => _X.,1,NoOp(Outbound call to ${EXTEN})
exten => _X.,n,Dial(SIP/${EXTEN}@provider)
exten => _X.,n,Hangup()

[from-office]
include => default
EOF

# Restart Asterisk
echo "📞 Restarting Asterisk..."
sudo systemctl restart asterisk
sudo systemctl enable asterisk

# Configure Nginx
echo "🌐 Configuring Nginx..."
sudo tee /etc/nginx/sites-available/rms-io << 'EOF'
server {
    listen 80;
    server_name _;

    # Frontend
    location / {
        root /opt/rms-io/frontend/rms-frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

# Enable Nginx site
sudo ln -sf /etc/nginx/sites-available/rms-io /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx

# Configure Redis
echo "🔴 Configuring Redis..."
sudo systemctl start redis-server
sudo systemctl enable redis-server

# Create PM2 ecosystem file
echo "⚙️ Creating PM2 configuration..."
cd /opt/rms-io
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'rms-io-backend',
    script: './backend/index.js',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
};
EOF

# Start application with PM2
echo "🚀 Starting application..."
cd /opt/rms-io
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# Create systemd service for PM2
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME

# Setup firewall
echo "🔥 Configuring firewall..."
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow 5060/udp  # SIP
sudo ufw --force enable

# Create backup script
echo "💾 Creating backup script..."
sudo tee /opt/rms-io/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/opt/rms-io/backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# Backup database
pg_dump -h localhost -U rmsuser -d rmsdb > $BACKUP_DIR/rmsdb_$DATE.sql

# Backup recordings
tar -czf $BACKUP_DIR/recordings_$DATE.tar.gz /opt/rms-io/backend/recordings/

# Keep only last 7 days of backups
find $BACKUP_DIR -name "*.sql" -mtime +7 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete

echo "Backup completed: $DATE"
EOF

chmod +x /opt/rms-io/backup.sh

# Add backup to crontab
echo "⏰ Setting up automated backups..."
(crontab -l 2>/dev/null; echo "0 2 * * * /opt/rms-io/backup.sh") | crontab -

# Create log rotation
sudo tee /etc/logrotate.d/rms-io << 'EOF'
/opt/rms-io/backend/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 ubuntu ubuntu
    postrotate
        pm2 reload rms-io-backend
    endscript
}
EOF

# Final status check
echo "🔍 Checking service status..."
echo "PostgreSQL: $(sudo systemctl is-active postgresql)"
echo "Redis: $(sudo systemctl is-active redis-server)"
echo "Asterisk: $(sudo systemctl is-active asterisk)"
echo "Nginx: $(sudo systemctl is-active nginx)"
echo "PM2 Backend: $(pm2 list | grep rms-io-backend | awk '{print $10}')"

echo ""
echo "✅ RMS.io deployment completed successfully!"
echo ""
echo "🌐 Access your application at: http://$(curl -s ifconfig.me)"
echo "📊 Backend API: http://$(curl -s ifconfig.me)/api"
echo "📞 SIP Server: $(curl -s ifconfig.me):5060"
echo ""
echo "📋 Default credentials:"
echo "   Database: rmsuser / rmspassword"
echo "   SIP Extensions: 6001, 6002 / verysecretpassword"
echo ""
echo "🔧 Management commands:"
echo "   pm2 status                 - Check backend status"
echo "   pm2 logs rms-io-backend   - View backend logs"
echo "   pm2 restart rms-io-backend - Restart backend"
echo "   sudo systemctl status nginx - Check web server"
echo "   /opt/rms-io/backup.sh     - Manual backup"
echo ""
echo "📁 Important directories:"
echo "   Application: /opt/rms-io"
echo "   Recordings: /opt/rms-io/backend/recordings"
echo "   Backups: /opt/rms-io/backups"
echo "   Logs: /opt/rms-io/backend/logs"
echo ""
echo "🎉 Your RMS.io Smart Progressive Dialing CRM System is ready!"

