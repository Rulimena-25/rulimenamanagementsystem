import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Label } from '@/components/ui/label.jsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog.jsx';
import { 
  Target, 
  Plus, 
  Upload, 
  Download,
  Edit,
  Trash2,
  Play,
  Pause,
  BarChart3
} from 'lucide-react';

const CampaignManager = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [uploadStats, setUploadStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);

  const API_BASE = 'https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api';

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('rms_token');
      const headers = {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
      };

      const [campaignsRes, statsRes] = await Promise.all([
        fetch(`${API_BASE}/campaigns`, { headers }),
        fetch(`${API_BASE}/upload/stats`, { headers })
      ]);

      // Check if responses are ok
      if (!campaignsRes.ok || !statsRes.ok) {
        throw new Error('Failed to fetch data');
      }

      const campaignsData = await campaignsRes.json();
      const statsData = await statsRes.json();

      setCampaigns(Array.isArray(campaignsData) ? campaignsData : []);
      setUploadStats(statsData);
    } catch (error) {
      console.error('Error fetching data:', error);
      setCampaigns([]);
      setUploadStats(null);
    } finally {
      setLoading(false);
    }
  };

  const createCampaign = async () => {
    if (!newCampaignName.trim()) {
      alert('Please enter a campaign name');
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCampaignName })
      });

      if (response.ok) {
        setNewCampaignName('');
        setIsCreateDialogOpen(false);
        fetchData();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create campaign');
      }
    } catch (error) {
      console.error('Error creating campaign:', error);
      alert('Error creating campaign');
    }
  };

  const updateCampaignStatus = async (campaignId, status) => {
    try {
      const response = await fetch(`${API_BASE}/campaigns/${campaignId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });

      if (response.ok) {
        fetchData();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to update campaign status');
      }
    } catch (error) {
      console.error('Error updating campaign:', error);
      alert('Error updating campaign');
    }
  };

  const handleFileUpload = async (campaignId) => {
    if (!selectedFile) {
      alert('Please select a file to upload');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('campaignId', campaignId);

    try {
      setUploadProgress({ status: 'uploading', progress: 0 });

      const response = await fetch(`${API_BASE}/upload/leads`, {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setUploadProgress({ 
          status: 'completed', 
          result: result.data 
        });
        setSelectedFile(null);
        fetchData();
        
        // Clear progress after 3 seconds
        setTimeout(() => setUploadProgress(null), 3000);
      } else {
        const error = await response.json();
        setUploadProgress({ 
          status: 'error', 
          error: error.error || 'Upload failed' 
        });
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      setUploadProgress({ 
        status: 'error', 
        error: 'Upload failed' 
      });
    }
  };

  const downloadTemplate = async (format) => {
    try {
      const response = await fetch(`${API_BASE}/upload/template/${format}`);
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `leads_template.${format}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Failed to download template');
      }
    } catch (error) {
      console.error('Error downloading template:', error);
      alert('Error downloading template');
    }
  };

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'active': return 'default';
      case 'paused': return 'secondary';
      case 'completed': return 'outline';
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
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-2">Campaign Manager</h1>
            <p className="text-slate-600">Create and manage your calling campaigns</p>
          </div>
          
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-2" />
                New Campaign
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Campaign</DialogTitle>
                <DialogDescription>
                  Enter a name for your new calling campaign
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="campaignName">Campaign Name</Label>
                  <Input
                    id="campaignName"
                    value={newCampaignName}
                    onChange={(e) => setNewCampaignName(e.target.value)}
                    placeholder="Enter campaign name"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createCampaign}>
                    Create Campaign
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Upload Stats */}
        {uploadStats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{uploadStats.total_leads}</div>
                <p className="text-xs text-muted-foreground">
                  {uploadStats.unique_customers} unique customers
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">New Leads</CardTitle>
                <Plus className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{uploadStats.new_leads}</div>
                <p className="text-xs text-muted-foreground">
                  Ready for calling
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Phone Coverage</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{uploadStats.phone_coverage}%</div>
                <p className="text-xs text-muted-foreground">
                  {uploadStats.leads_with_phone} leads with phone
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Contacted</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">{uploadStats.contacted_leads}</div>
                <p className="text-xs text-muted-foreground">
                  Successfully contacted
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Main Content */}
        <Tabs defaultValue="campaigns" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="upload">Upload Leads</TabsTrigger>
          </TabsList>

          <TabsContent value="campaigns">
            <Card className="bg-white shadow-lg">
              <CardHeader>
                <CardTitle>Campaign List</CardTitle>
                <CardDescription>Manage your calling campaigns</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.map((campaign) => (
                    <div key={campaign.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50 transition-colors">
                      <div className="flex-1">
                        <h4 className="font-medium text-lg">{campaign.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          Created {new Date(campaign.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <Badge variant={getStatusBadgeVariant(campaign.status)}>
                          {campaign.status}
                        </Badge>
                        
                        <div className="flex gap-2">
                          {campaign.status === 'active' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateCampaignStatus(campaign.id, 'paused')}
                            >
                              <Pause className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateCampaignStatus(campaign.id, 'active')}
                            >
                              <Play className="h-4 w-4" />
                            </Button>
                          )}
                          
                          <Button size="sm" variant="outline">
                            <Edit className="h-4 w-4" />
                          </Button>
                          
                          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {campaigns.length === 0 && (
                    <div className="text-center py-12">
                      <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-muted-foreground mb-2">No campaigns yet</h3>
                      <p className="text-muted-foreground mb-4">Create your first campaign to get started</p>
                      <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Campaign
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upload Section */}
              <Card className="bg-white shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="h-5 w-5" />
                    Upload Leads
                  </CardTitle>
                  <CardDescription>
                    Upload CSV, XLS, or XLSX files with lead data
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="file">Select File</Label>
                    <Input
                      id="file"
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={(e) => setSelectedFile(e.target.files[0])}
                    />
                    {selectedFile && (
                      <p className="text-sm text-muted-foreground mt-1">
                        Selected: {selectedFile.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="campaign">Select Campaign</Label>
                    <select 
                      id="campaign" 
                      className="w-full p-2 border rounded-md"
                      onChange={(e) => {
                        if (e.target.value) {
                          handleFileUpload(e.target.value);
                        }
                      }}
                    >
                      <option value="">Choose a campaign...</option>
                      {campaigns.map((campaign) => (
                        <option key={campaign.id} value={campaign.id}>
                          {campaign.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {uploadProgress && (
                    <div className="p-4 border rounded-lg">
                      {uploadProgress.status === 'uploading' && (
                        <div className="text-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                          <p>Uploading and processing file...</p>
                        </div>
                      )}
                      
                      {uploadProgress.status === 'completed' && (
                        <div className="text-green-600">
                          <h4 className="font-medium">Upload Successful!</h4>
                          <p className="text-sm">
                            Processed {uploadProgress.result.processedRows} rows, 
                            inserted {uploadProgress.result.insertedRows} leads
                          </p>
                          {uploadProgress.result.duplicates > 0 && (
                            <p className="text-sm text-orange-600">
                              {uploadProgress.result.duplicates} duplicates skipped
                            </p>
                          )}
                        </div>
                      )}
                      
                      {uploadProgress.status === 'error' && (
                        <div className="text-red-600">
                          <h4 className="font-medium">Upload Failed</h4>
                          <p className="text-sm">{uploadProgress.error}</p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Templates Section */}
              <Card className="bg-white shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Download className="h-5 w-5" />
                    Download Templates
                  </CardTitle>
                  <CardDescription>
                    Download sample templates to format your data correctly
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="font-medium">Required Columns:</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• AgentID (optional)</li>
                      <li>• CustomerID</li>
                      <li>• ProductID</li>
                      <li>• Phone Number 1, Phone Number 2, etc.</li>
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-medium">Auto-detected Phone Columns:</h4>
                    <p className="text-sm text-muted-foreground">
                      The system automatically detects columns containing phone numbers
                      and converts them to Indonesian format (628xxx).
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      onClick={() => downloadTemplate('csv')}
                      className="flex-1"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      CSV Template
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => downloadTemplate('xlsx')}
                      className="flex-1"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Excel Template
                    </Button>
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

export default CampaignManager;

