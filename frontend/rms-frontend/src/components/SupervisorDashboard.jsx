import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { 
  Phone, 
  Users, 
  Target, 
  Activity, 
  Play, 
  Pause, 
  Upload,
  BarChart3,
  Clock,
  PhoneCall
} from 'lucide-react';

const SupervisorDashboard = () => {
  const [dialerStatus, setDialerStatus] = useState(null);
  const [dialerStats, setDialerStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [agents, setAgents] = useState([]);
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);

  const API_BASE = 'https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api';

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [statusRes, statsRes, campaignsRes, agentsRes, callsRes] = await Promise.all([
        fetch(`${API_BASE}/dialer/status`),
        fetch(`${API_BASE}/dialer/stats`),
        fetch(`${API_BASE}/campaigns`),
        fetch(`${API_BASE}/agents`),
        fetch(`${API_BASE}/dialer/calls?limit=20`)
      ]);

      const statusData = await statusRes.json();
      const statsData = await statsRes.json();
      const campaignsData = await campaignsRes.json();
      const agentsData = await agentsRes.json();
      const callsData = await callsRes.json();

      setDialerStatus(statusData);
      setDialerStats(statsData);
      setCampaigns(campaignsData);
      setAgents(agentsData);
      setCalls(callsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const startDialing = async () => {
    try {
      const campaignId = campaigns.find(c => c.status === 'active')?.id;
      const agentId = agents.find(a => a.status === 'available')?.id;
      
      if (!campaignId || !agentId) {
        alert('No active campaign or available agent found');
        return;
      }

      const response = await fetch(`${API_BASE}/dialer/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignId, agentId })
      });

      if (response.ok) {
        fetchData();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to start dialing');
      }
    } catch (error) {
      console.error('Error starting dialer:', error);
      alert('Error starting dialer');
    }
  };

  const stopDialing = async () => {
    try {
      const response = await fetch(`${API_BASE}/dialer/stop`, {
        method: 'POST'
      });

      if (response.ok) {
        fetchData();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to stop dialing');
      }
    } catch (error) {
      console.error('Error stopping dialer:', error);
      alert('Error stopping dialer');
    }
  };

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'active': case 'available': case 'answered': return 'default';
      case 'paused': case 'busy': case 'no_answer': return 'secondary';
      case 'completed': case 'contacted': return 'outline';
      case 'offline': case 'failed': return 'destructive';
      default: return 'outline';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Supervisor Dashboard</h1>
          <p className="text-slate-600">Monitor and control dialing operations</p>
        </div>

        {/* Dialer Control */}
        <div className="mb-8">
          <Card className="bg-white shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PhoneCall className="h-5 w-5" />
                Dialer Control
              </CardTitle>
              <CardDescription>Start, stop, and monitor dialing operations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex gap-2">
                  <Button 
                    onClick={startDialing}
                    disabled={dialerStatus?.isDialing}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Start Dialing
                  </Button>
                  <Button 
                    onClick={stopDialing}
                    disabled={!dialerStatus?.isDialing}
                    variant="destructive"
                  >
                    <Pause className="h-4 w-4 mr-2" />
                    Stop Dialing
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${dialerStatus?.isDialing ? 'bg-green-500' : 'bg-red-500'}`}></div>
                  <span className="font-medium">
                    {dialerStatus?.isDialing ? 'Dialing Active' : 'Dialing Stopped'}
                  </span>
                </div>
              </div>
              
              {dialerStatus && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-slate-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">{dialerStatus.currentCalls}</div>
                    <div className="text-sm text-slate-600">Current Calls</div>
                  </div>
                  <div className="text-center p-4 bg-slate-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">{dialerStatus.maxConcurrentCalls}</div>
                    <div className="text-sm text-slate-600">Max Concurrent</div>
                  </div>
                  <div className="text-center p-4 bg-slate-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">{dialerStatus.callsPerMinute}</div>
                    <div className="text-sm text-slate-600">Calls/Minute</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-white shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Calls Today</CardTitle>
              <Phone className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{dialerStats?.total_calls || 0}</div>
              <p className="text-xs text-muted-foreground">
                {dialerStats?.answer_rate || 0}% answer rate
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Answered Calls</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{dialerStats?.answered_calls || 0}</div>
              <p className="text-xs text-muted-foreground">
                Successful connections
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Agents</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{agents.filter(a => a.status === 'available').length}</div>
              <p className="text-xs text-muted-foreground">
                {agents.length} total agents
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-lg hover:shadow-xl transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Call Duration</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Math.round(dialerStats?.avg_duration || 0)}s</div>
              <p className="text-xs text-muted-foreground">
                Average duration
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for detailed views */}
        <Tabs defaultValue="campaigns" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="agents">Agents</TabsTrigger>
            <TabsTrigger value="calls">Recent Calls</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="campaigns">
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle>Campaign Status</CardTitle>
                <CardDescription>Monitor campaign performance</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.map((campaign) => (
                    <div key={campaign.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{campaign.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          Created {new Date(campaign.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(campaign.status)}>
                        {campaign.status}
                      </Badge>
                    </div>
                  ))}
                  {campaigns.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No campaigns found</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="agents">
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle>Agent Status</CardTitle>
                <CardDescription>Monitor agent availability and performance</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {agents.map((agent) => (
                    <div key={agent.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{agent.name}</h4>
                        <p className="text-sm text-muted-foreground">{agent.email}</p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(agent.status)}>
                        {agent.status}
                      </Badge>
                    </div>
                  ))}
                  {agents.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No agents found</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="calls">
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle>Recent Calls</CardTitle>
                <CardDescription>Latest call activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {calls.map((call) => (
                    <div key={call.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{call.phone_number}</h4>
                        <p className="text-sm text-muted-foreground">
                          Agent: {call.agent_name} • Duration: {call.duration || 0}s
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(call.created_at).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(call.status)}>
                        {call.status}
                      </Badge>
                    </div>
                  ))}
                  {calls.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No recent calls</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-white shadow-lg">
                <CardHeader>
                  <CardTitle>Call Distribution</CardTitle>
                  <CardDescription>Breakdown of call outcomes</CardDescription>
                </CardHeader>
                <CardContent>
                  {dialerStats && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span>Answered</span>
                        <span className="font-medium">{dialerStats.answered_calls || 0}</span>
                      </div>
                      <Progress value={(dialerStats.answered_calls / dialerStats.total_calls) * 100 || 0} className="h-2" />
                      
                      <div className="flex justify-between items-center">
                        <span>No Answer</span>
                        <span className="font-medium">{dialerStats.no_answer_calls || 0}</span>
                      </div>
                      <Progress value={(dialerStats.no_answer_calls / dialerStats.total_calls) * 100 || 0} className="h-2" />
                      
                      <div className="flex justify-between items-center">
                        <span>Busy</span>
                        <span className="font-medium">{dialerStats.busy_calls || 0}</span>
                      </div>
                      <Progress value={(dialerStats.busy_calls / dialerStats.total_calls) * 100 || 0} className="h-2" />
                      
                      <div className="flex justify-between items-center">
                        <span>Voicemail</span>
                        <span className="font-medium">{dialerStats.voicemail_calls || 0}</span>
                      </div>
                      <Progress value={(dialerStats.voicemail_calls / dialerStats.total_calls) * 100 || 0} className="h-2" />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-white shadow-lg">
                <CardHeader>
                  <CardTitle>Performance Metrics</CardTitle>
                  <CardDescription>Key performance indicators</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-green-600">{dialerStats?.answer_rate || 0}%</div>
                      <div className="text-sm text-muted-foreground">Answer Rate</div>
                    </div>
                    
                    <div className="text-center">
                      <div className="text-3xl font-bold text-blue-600">{Math.round(dialerStats?.avg_duration || 0)}</div>
                      <div className="text-sm text-muted-foreground">Avg Duration (seconds)</div>
                    </div>
                    
                    <div className="text-center">
                      <div className="text-3xl font-bold text-purple-600">{dialerStats?.total_calls || 0}</div>
                      <div className="text-sm text-muted-foreground">Total Calls Today</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default SupervisorDashboard;

