# RMS.io Deployment Guide for VPS Ubuntu 22

## System Requirements
- Ubuntu 22.04 LTS
- Node.js 20.x
- PostgreSQL 14+
- Redis 6+
- Asterisk 18+

## Installation Steps

### 1. Update System
```bash
sudo apt-get update && sudo apt-get upgrade -y
```

### 2. Install Dependencies
```bash
# Install PostgreSQL
sudo apt-get install -y postgresql postgresql-contrib

# Install Redis
sudo apt-get install -y redis-server

# Install Asterisk
sudo apt-get install -y asterisk

# Install Node.js
sudo apt-get install -y nodejs npm
```

### 3. Database Setup
```bash
# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database and user
sudo -u postgres psql -c "CREATE USER rmsuser WITH PASSWORD 'rmspassword';"
sudo -u postgres psql -c "CREATE DATABASE rmsdb OWNER rmsuser;"

# Create tables
PGPASSWORD=rmspassword psql -h localhost -U rmsuser -d rmsdb -c "
CREATE TABLE IF NOT EXISTS campaigns (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    campaign_id INTEGER REFERENCES campaigns(id),
    customer_id VARCHAR(100),
    product_id VARCHAR(100),
    phone_number VARCHAR(20),
    phone_number_2 VARCHAR(20),
    status VARCHAR(50) DEFAULT 'new',
    priority INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agents (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE,
    status VARCHAR(50) DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calls (
    id SERIAL PRIMARY KEY,
    lead_id INTEGER REFERENCES leads(id),
    agent_id INTEGER REFERENCES agents(id),
    phone_number VARCHAR(20),
    status VARCHAR(50),
    duration INTEGER,
    recording_path VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"
```

### 4. Configure Asterisk
```bash
# Create SIP configuration
sudo tee /etc/asterisk/sip.conf > /dev/null << 'EOF'
[general]
port = 5060
bindaddr = 0.0.0.0
transport = udp
externhost = 103.22.251.101
localnet = 10.0.0.0/255.0.0.0
localnet = 172.16.0.0/12
localnet = 192.168.0.0/16
qualify = yes

[pelit4_MLG]
type = friend
host = dynamic
username = pelit4_MLG
secret = MLGP3lit410
disallow = all
allow = ulaw
allow = alaw
allow = g729
context = default
EOF

# Create extensions configuration
sudo tee /etc/asterisk/extensions.conf > /dev/null << 'EOF'
[general]
static=yes
writeprotect=no
clearglobalvars=no

[globals]

[default]
exten => _X.,1,Dial(SIP/pelit4_MLG/${EXTEN})
exten => _X.,n,Hangup()

[outbound]
exten => _X.,1,Dial(SIP/pelit4_MLG/${EXTEN})
exten => _X.,n,Hangup()
EOF

# Restart Asterisk
sudo systemctl restart asterisk
sudo systemctl enable asterisk
```

### 5. Deploy Backend
```bash
# Clone or copy backend files to /opt/rms-io/backend
sudo mkdir -p /opt/rms-io/backend
# Copy backend files here

cd /opt/rms-io/backend
npm install

# Create systemd service
sudo tee /etc/systemd/system/rms-backend.service > /dev/null << 'EOF'
[Unit]
Description=RMS.io Backend
After=network.target postgresql.service redis.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/rms-io/backend
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable rms-backend
sudo systemctl start rms-backend
```

### 6. Deploy Frontend
```bash
# Clone or copy frontend files to /opt/rms-io/frontend
sudo mkdir -p /opt/rms-io/frontend
# Copy frontend files here

cd /opt/rms-io/frontend
npm install
npm run build

# Serve with nginx or serve static files
sudo apt-get install -y nginx

sudo tee /etc/nginx/sites-available/rms-io > /dev/null << 'EOF'
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        root /opt/rms-io/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }
    
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/rms-io /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

### 7. Configure Firewall
```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow 5060/udp  # SIP
sudo ufw --force enable
```

## Service Management

### Start Services
```bash
sudo systemctl start postgresql redis-server asterisk rms-backend nginx
```

### Check Status
```bash
sudo systemctl status postgresql redis-server asterisk rms-backend nginx
```

### View Logs
```bash
sudo journalctl -u rms-backend -f
```

## Configuration Files

### Backend Environment Variables
Create `/opt/rms-io/backend/.env`:
```
NODE_ENV=production
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=rmsdb
DB_USER=rmsuser
DB_PASSWORD=rmspassword
REDIS_URL=redis://localhost:6379
```

### Frontend Configuration
Update API base URL in frontend to point to your domain or IP address.

## Security Considerations

1. Change default passwords
2. Configure SSL/TLS certificates
3. Set up proper firewall rules
4. Regular security updates
5. Database backup strategy
6. Monitor system logs

## Troubleshooting

### Common Issues
1. **Database connection failed**: Check PostgreSQL service and credentials
2. **Redis connection failed**: Check Redis service status
3. **SIP registration failed**: Verify Asterisk configuration and network settings
4. **Frontend not loading**: Check nginx configuration and build files
5. **API endpoints not working**: Check backend service status and logs

### Log Locations
- Backend: `sudo journalctl -u rms-backend`
- Nginx: `/var/log/nginx/error.log`
- PostgreSQL: `/var/log/postgresql/`
- Asterisk: `/var/log/asterisk/`

