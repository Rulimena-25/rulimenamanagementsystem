# RMS.io - Smart Progressive Dialing CRM System

A comprehensive Customer Relationship Management (CRM) system with intelligent progressive dialing capabilities, built for modern call centers and sales teams.

## 🚀 Features

### ✅ Phase 1: MVP (Completed)
- **PostgreSQL & Redis Setup** - Robust database and caching infrastructure
- **SIP Server (Asterisk)** - Complete telephony integration with configurable extensions
- **Lead Management API** - Full CRUD operations for lead management
- **Agent Dashboard** - React-based responsive dashboard for agents
- **Progressive Dialer Logic** - Intelligent call pacing and distribution
- **Data Upload Engine** - Excel/CSV parser with automatic phone number detection

### ✅ Phase 2: Core Features (Completed)
- **Supervisor Dashboard** - Real-time monitoring and control interface
- **Call Recording & Logging** - Automatic call recording with file management
- **Campaign Management UI** - Complete campaign creation and management
- **Retry Logic** - Intelligent retry scheduling based on call outcomes
- **Admin Panel** - Agent, campaign, and dialer mode control

### 🔄 Phase 3: AI Integration (Roadmap)
- Lead scoring model
- Voicemail detection
- Time optimization
- AI integration to dialer engine

### 🔄 Phase 4: Dialer Modes (Roadmap)
- Predictive dialer logic (multi-call pacing)
- Manual dialer (agent-triggered)
- Turbo dialer (auto-blast with agent pool)

### 🔄 Phase 5: Scaling & Reporting (Roadmap)
- Dockerize all services
- Kubernetes deployment
- Real-time analytics dashboard
- Multi-tenant support
- Internationalization (i18n)

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │   Database      │
│   (React)       │◄──►│   (Node.js)     │◄──►│  (PostgreSQL)   │
│   Port: 5173    │    │   Port: 3000    │    │   Port: 5432    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌─────────────────┐              │
         │              │     Redis       │              │
         └──────────────│   (Cache)       │──────────────┘
                        │   Port: 6379    │
                        └─────────────────┘
                                 │
                        ┌─────────────────┐
                        │    Asterisk     │
                        │  (SIP Server)   │
                        │   Port: 5060    │
                        └─────────────────┘
```

## 📦 Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **PostgreSQL** - Primary database
- **Redis** - Caching and session management
- **Asterisk** - SIP/VoIP telephony server

### Frontend
- **React** - UI framework
- **Tailwind CSS** - Styling framework
- **Vite** - Build tool and development server

### Infrastructure
- **Ubuntu 22.04** - Operating system
- **Nginx** - Web server and reverse proxy
- **PM2** - Process manager
- **Systemd** - Service management

## 🚀 Quick Deployment to VPS

### Prerequisites
- Ubuntu 22.04 VPS with root access
- Minimum 2GB RAM, 20GB storage
- Public IP address

### One-Command Deployment
```bash
# Clone the repository
git clone <your-repo-url>
cd rms-io

# Run the deployment script
sudo ./deployment-script.sh
```

The deployment script will automatically:
1. Install all required dependencies (Node.js, PostgreSQL, Redis, Asterisk, Nginx)
2. Configure the database with sample data
3. Set up the SIP server with default extensions
4. Build and deploy the frontend
5. Configure Nginx as reverse proxy
6. Start all services with PM2
7. Set up automated backups and log rotation
8. Configure firewall rules

### Manual Deployment Steps

If you prefer manual deployment:

1. **System Setup**
```bash
sudo apt-get update && sudo apt-get upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs postgresql redis-server asterisk nginx
```

2. **Database Setup**
```bash
sudo -u postgres psql -c "CREATE USER rmsuser WITH PASSWORD 'rmspassword';"
sudo -u postgres psql -c "CREATE DATABASE rmsdb OWNER rmsuser;"
```

3. **Application Setup**
```bash
cd backend && npm install
cd ../frontend/rms-frontend && npm install && npm run build
```

4. **Service Configuration**
```bash
# Configure Nginx, Asterisk, and start services
# See deployment-script.sh for detailed configuration
```

## 🔧 Configuration

### Database Configuration
- **Host**: localhost
- **Port**: 5432
- **Database**: rmsdb
- **User**: rmsuser
- **Password**: rmspassword

### SIP Configuration
- **Server**: Your VPS IP:5060
- **Extensions**: 6001, 6002
- **Password**: verysecretpassword

### API Endpoints

#### Campaigns
- `GET /api/campaigns` - List all campaigns
- `POST /api/campaigns` - Create new campaign
- `PUT /api/campaigns/:id/status` - Update campaign status

#### Leads
- `GET /api/leads` - List leads with filters
- `POST /api/leads` - Create new lead
- `PUT /api/leads/:id` - Update lead

#### Dialer
- `POST /api/dialer/start` - Start progressive dialing
- `POST /api/dialer/stop` - Stop dialing
- `GET /api/dialer/status` - Get dialer status
- `GET /api/dialer/stats` - Get dialing statistics

#### Upload
- `POST /api/upload/leads` - Upload leads file (CSV/Excel)
- `GET /api/upload/template/:format` - Download template
- `GET /api/upload/stats` - Get upload statistics

#### Recordings
- `GET /api/recordings` - List call recordings
- `GET /api/recordings/download/:callId` - Download recording
- `GET /api/recordings/stats` - Get recording statistics

#### Retry
- `POST /api/retry/schedule` - Schedule retry for lead
- `GET /api/retry/due` - Get due retries
- `POST /api/retry/process` - Process scheduled retries

## 📊 Usage

### 1. Access the Application
Navigate to `http://your-vps-ip` in your browser.

### 2. Create a Campaign
1. Go to the Campaigns tab
2. Click "New Campaign"
3. Enter campaign name and save

### 3. Upload Leads
1. Go to Campaigns → Upload Leads tab
2. Download the template file
3. Fill in your lead data
4. Upload the file and select a campaign

### 4. Start Dialing
1. Go to Supervisor Dashboard
2. Click "Start Dialing"
3. Monitor real-time statistics

### 5. Manage Agents
1. Add agents through the Agents section
2. Monitor agent status and performance
3. Assign agents to campaigns

## 🔍 Monitoring & Management

### Service Status
```bash
# Check all services
sudo systemctl status postgresql redis-server asterisk nginx
pm2 status

# View logs
pm2 logs rms-io-backend
sudo tail -f /var/log/nginx/access.log
```

### Database Management
```bash
# Connect to database
PGPASSWORD=rmspassword psql -h localhost -U rmsuser -d rmsdb

# Backup database
pg_dump -h localhost -U rmsuser -d rmsdb > backup.sql

# Restore database
PGPASSWORD=rmspassword psql -h localhost -U rmsuser -d rmsdb < backup.sql
```

### Performance Monitoring
- **CPU/Memory**: Use `htop` or `top`
- **Disk Usage**: Use `df -h`
- **Network**: Use `netstat -tulpn`
- **Application Logs**: `pm2 logs`

## 🔒 Security

### Default Security Measures
- Firewall configured (UFW)
- Database access restricted to localhost
- Nginx security headers
- PM2 process isolation

### Recommended Additional Security
1. **SSL Certificate**: Use Let's Encrypt for HTTPS
2. **Database Security**: Change default passwords
3. **Access Control**: Implement user authentication
4. **Network Security**: Use VPN for admin access

## 🆘 Troubleshooting

### Common Issues

1. **Backend Not Starting**
```bash
pm2 logs rms-io-backend
# Check for database connection errors
```

2. **Database Connection Failed**
```bash
sudo systemctl status postgresql
# Ensure PostgreSQL is running and credentials are correct
```

3. **SIP Registration Failed**
```bash
sudo asterisk -r
sip show peers
# Check Asterisk configuration and network connectivity
```

4. **Frontend Not Loading**
```bash
sudo nginx -t
sudo systemctl status nginx
# Check Nginx configuration and build files
```

## 📞 Support

For technical support and questions:
- **Documentation**: Check this README and deployment guide
- **Logs**: Always check application logs first
- **Configuration**: Verify all configuration files
- **Network**: Ensure all required ports are open

## 📄 License

This project is proprietary software. All rights reserved.

## 🎯 Roadmap

See the todo.md file for detailed development roadmap and upcoming features.

---

**RMS.io** - Revolutionizing call center operations with intelligent automation and real-time insights.

