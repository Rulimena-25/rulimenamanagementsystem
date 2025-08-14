import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  Download, 
  Trash2, 
  Calendar, 
  Clock, 
  Phone, 
  User, 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  FileText,
  Filter,
  Search,
  Volume2,
  VolumeX,
  SkipBack,
  SkipForward,
  RefreshCw
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

const RecordingReporting = () => {
  const [activeTab, setActiveTab] = useState('recordings');
  const [recordings, setRecordings] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('today');
  const [playingRecording, setPlayingRecording] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [recordingsRes, analyticsRes] = await Promise.all([
        fetch('https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/recordings'),
        fetch("https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/analytics/dashboard")
      ]);

      const [recordingsData, analyticsData] = await Promise.all([
        recordingsRes.json(),
        analyticsRes.json()
      ]);

      setRecordings(recordingsData);
      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error fetching data:', error);
      // Mock data for demo
      setRecordings([
        {
          id: 1,
          call_id: 'CALL001',
          agent_name: 'Agent Smith',
          customer_phone: '628123456789',
          duration: 180,
          file_path: '/recordings/call_001.wav',
          created_at: new Date().toISOString(),
          status: 'completed',
          call_outcome: 'answered'
        },
        {
          id: 2,
          call_id: 'CALL002',
          agent_name: 'Agent Johnson',
          customer_phone: '628123456790',
          duration: 95,
          file_path: '/recordings/call_002.wav',
          created_at: new Date(Date.now() - 3600000).toISOString(),
          status: 'completed',
          call_outcome: 'voicemail'
        },
        {
          id: 3,
          call_id: 'CALL003',
          agent_name: 'Agent Brown',
          customer_phone: '628123456791',
          duration: 240,
          file_path: '/recordings/call_003.wav',
          created_at: new Date(Date.now() - 7200000).toISOString(),
          status: 'completed',
          call_outcome: 'answered'
        }
      ]);

      setAnalytics({
        calls: {
          total: 150,
          answered: 95,
          voicemail: 30,
          no_answer: 20,
          busy: 5,
          answer_rate: 63.33,
          avg_duration: 145
        },
        trends: [
          { date: '2025-08-08', calls: 45, answered: 28 },
          { date: '2025-08-09', calls: 52, answered: 35 },
          { date: '2025-08-10', calls: 38, answered: 22 },
          { date: '2025-08-11', calls: 61, answered: 41 },
          { date: '2025-08-12', calls: 54, answered: 34 }
        ]
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPhoneNumber = (number) => {
    if (!number) return '';
    if (number.startsWith('628')) {
      return `+${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 9)} ${number.slice(9)}`;
    }
    return number;
  };

  const handlePlayPause = (recording) => {
    if (playingRecording?.id === recording.id) {
      setPlayingRecording(null);
    } else {
      setPlayingRecording(recording);
      setDuration(recording.duration);
      setCurrentTime(0);
    }
  };

  const handleDownload = (recording) => {
    // Simulate download
    const link = document.createElement('a');
    link.href = `#${recording.file_path}`;
    link.download = `recording_${recording.call_id}.wav`;
    link.click();
  };

  const handleDelete = async (recordingId) => {
    if (window.confirm('Are you sure you want to delete this recording?')) {
      try {
        await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/recordings/${recordingId}`, {
          method: 'DELETE'
        });
        setRecordings(recordings.filter(r => r.id !== recordingId));
      } catch (error) {
        console.error('Error deleting recording:', error);
      }
    }
  };

  const filteredRecordings = recordings.filter(recording => {
    const matchesSearch = 
      recording.call_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recording.agent_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recording.customer_phone.includes(searchTerm);
    
    const recordingDate = new Date(recording.created_at);
    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    let matchesDate = true;
    if (dateFilter === 'today') {
      matchesDate = recordingDate.toDateString() === today.toDateString();
    } else if (dateFilter === 'yesterday') {
      matchesDate = recordingDate.toDateString() === yesterday.toDateString();
    } else if (dateFilter === 'week') {
      matchesDate = recordingDate >= weekAgo;
    }
    
    return matchesSearch && matchesDate;
  });

  const renderRecordings = () => (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search recordings..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            </div>
          </div>
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Audio Player */}
      {playingRecording && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-medium text-gray-900">Now Playing</h3>
              <p className="text-sm text-gray-600">
                {playingRecording.call_id} - {playingRecording.agent_name}
              </p>
            </div>
            <button
              onClick={() => setPlayingRecording(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              ×
            </button>
          </div>
          
          <div className="flex items-center space-x-4">
            <button className="p-2 rounded-full bg-gray-100 hover:bg-gray-200">
              <SkipBack size={16} />
            </button>
            <button
              onClick={() => handlePlayPause(playingRecording)}
              className="p-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              {playingRecording ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <button className="p-2 rounded-full bg-gray-100 hover:bg-gray-200">
              <SkipForward size={16} />
            </button>
            
            <div className="flex-1 mx-4">
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-500">{formatDuration(currentTime)}</span>
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full" 
                    style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                  ></div>
                </div>
                <span className="text-sm text-gray-500">{formatDuration(duration)}</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setMuted(!muted)}
                className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={muted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-20"
              />
            </div>
          </div>
        </div>
      )}

      {/* Recordings List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Call Recordings</h2>
          <p className="text-sm text-gray-600">
            {filteredRecordings.length} recordings found
          </p>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Call Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Agent
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Duration
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Outcome
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredRecordings.map((recording) => (
                <tr key={recording.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Phone className="h-4 w-4 text-gray-400 mr-2" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">{recording.call_id}</div>
                        <div className="text-sm text-gray-500">Recording #{recording.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <User className="h-4 w-4 text-gray-400 mr-2" />
                      <div className="text-sm text-gray-900">{recording.agent_name}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatPhoneNumber(recording.customer_phone)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Clock className="h-4 w-4 text-gray-400 mr-2" />
                      <div className="text-sm text-gray-900">{formatDuration(recording.duration)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-block px-2 py-1 text-xs rounded-full font-medium ${
                      recording.call_outcome === 'answered' 
                        ? 'bg-green-100 text-green-800'
                        : recording.call_outcome === 'voicemail'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {recording.call_outcome}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(recording.created_at)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handlePlayPause(recording)}
                        className="text-blue-600 hover:text-blue-900"
                        title="Play/Pause"
                      >
                        {playingRecording?.id === recording.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => handleDownload(recording)}
                        className="text-green-600 hover:text-green-900"
                        title="Download"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(recording.id)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderReports = () => {
    if (!analytics) return <div>Loading analytics...</div>;

    const pieData = [
      { name: 'Answered', value: analytics.calls.answered, color: '#10B981' },
      { name: 'Voicemail', value: analytics.calls.voicemail, color: '#F59E0B' },
      { name: 'No Answer', value: analytics.calls.no_answer, color: '#EF4444' },
      { name: 'Busy', value: analytics.calls.busy, color: '#6B7280' }
    ];

    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Phone className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Calls</p>
                <p className="text-2xl font-semibold text-gray-900">{analytics.calls.total}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <TrendingUp className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Answer Rate</p>
                <p className="text-2xl font-semibold text-gray-900">{analytics.calls.answer_rate}%</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Clock className="h-8 w-8 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Avg Duration</p>
                <p className="text-2xl font-semibold text-gray-900">{formatDuration(analytics.calls.avg_duration)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <BarChart3 className="h-8 w-8 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Answered Calls</p>
                <p className="text-2xl font-semibold text-gray-900">{analytics.calls.answered}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Call Trends */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Call Trends</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analytics.trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="calls" stroke="#3B82F6" strokeWidth={2} />
                <Line type="monotone" dataKey="answered" stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Call Outcomes */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Call Outcomes</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Detailed Reports */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">Generate Reports</h3>
            <button className="flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700">
              <FileText className="mr-2 h-4 w-4" />
              Export Report
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Daily Report</h4>
              <p className="text-sm text-gray-600 mb-3">Comprehensive daily call statistics and performance metrics</p>
              <button className="w-full px-3 py-2 text-sm font-medium text-blue-600 border border-blue-600 rounded hover:bg-blue-50">
                Generate
              </button>
            </div>
            
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Agent Performance</h4>
              <p className="text-sm text-gray-600 mb-3">Individual agent statistics and productivity analysis</p>
              <button className="w-full px-3 py-2 text-sm font-medium text-blue-600 border border-blue-600 rounded hover:bg-blue-50">
                Generate
              </button>
            </div>
            
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Campaign Analysis</h4>
              <p className="text-sm text-gray-600 mb-3">Campaign effectiveness and ROI analysis</p>
              <button className="w-full px-3 py-2 text-sm font-medium text-blue-600 border border-blue-600 rounded hover:bg-blue-50">
                Generate
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Recording & Reporting</h1>
        <p className="text-gray-600">Manage call recordings and generate performance reports</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'recordings', name: 'Call Recordings', icon: Volume2 },
            { id: 'reports', name: 'Reports & Analytics', icon: BarChart3 }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="mr-2" size={16} />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      {activeTab === 'recordings' && renderRecordings()}
      {activeTab === 'reports' && renderReports()}
    </div>
  );
};

export default RecordingReporting;

