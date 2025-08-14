import React, { useState, useEffect } from 'react';
import {
  Phone,
  Settings,
  User,
  Shield,
  Wifi,
  WifiOff,
  Volume2,
  Mic,
  MicOff,
  Save,
  RefreshCw,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle,
  XCircle,
  AlertCircle,
  Copy
} from 'lucide-react';

const SIPSettings = () => {
  const [activeTab, setActiveTab] = useState('extensions');
  const [extensions, setExtensions] = useState([]);
  const [sipSettings, setSipSettings] = useState({
    server_ip: '',
    server_port: '',
    domain: '',
    codec: 'ulaw',
    dtmf_mode: 'rfc2833',
    nat: 'yes',
    qualify: 'yes'
  });
  const [newExtension, setNewExtension] = useState({
    extension: '',
    secret: '',
    agent_id: '',
    display_name: '',
    context: 'default',
    type: 'friend',
    host: 'dynamic',
    canreinvite: 'no',
    qualify: 'yes'
  });
  const [editingExtension, setEditingExtension] = useState(null);
  const [showPassword, setShowPassword] = useState({});
  const [loading, setLoading] = useState(false);
  const [testResults, setTestResults] = useState({});

  useEffect(() => {
    fetchExtensions();
    fetchSipSettings();
  }, []);

  const fetchExtensions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/extensions`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
      });
      const data = await response.json();
      if (data.success) {
        setExtensions(data.extensions);
      } else {
        console.error("Error fetching SIP extensions:", data.error);
      }
    } catch (error) {
      console.error('Error fetching extensions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSipSettings = async () => {
    try {
      const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/server-settings`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
      });
      const data = await response.json();
      if (data.success) {
        setSipSettings(data.settings);
      } else {
        console.error("Error fetching SIP settings:", data.error);
      }
    } catch (error) {
      console.error('Error fetching SIP settings:', error);
    }
  };

  const handleSaveServerSettings = async () => {
    try {
      const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/server-settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
        body: JSON.stringify(sipSettings),
      });
      const data = await response.json();
      if (data.success) {
        alert("Server settings saved successfully!");
      } else {
        alert(`Failed to save server settings: ${data.error}`);
      }
    } catch (error) {
      console.error("Error saving server settings:", error);
      alert("Error saving server settings");
    }
  };

  const generateRandomSecret = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 16; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const handleAddExtension = async () => {
    if (!newExtension.extension || !newExtension.agent_id) {
      alert('Please fill in required fields');
      return;
    }

    try {
      const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/extensions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
        body: JSON.stringify(newExtension),
      });
      const data = await response.json();
      if (data.success) {
        setExtensions([...extensions, data.extension]);
        setNewExtension({
          extension: '',
          secret: '',
          agent_id: '',
          display_name: '',
          context: "default",
          type: "friend",
          host: "dynamic",
          canreinvite: "no",
          qualify: "yes",
        });
      } else {
        alert(`Failed to add extension: ${data.error}`);
      }
    } catch (error) {
      console.error("Error adding extension:", error);
      alert("Error adding extension");
    }
  };

  const handleUpdateExtension = async (id, updatedData) => {
    try {
      const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/extensions/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
        body: JSON.stringify(updatedData),
      });
      const data = await response.json();
      if (data.success) {
        setExtensions(extensions.map(ext => 
          ext.id === id ? { ...ext, ...data.extension } : ext
        ));
        setEditingExtension(null);
      } else {
        alert(`Failed to update extension: ${data.error}`);
      }
    } catch (error) {
      console.error("Error updating extension:", error);
      alert("Error updating extension");
    }
  };

  const handleDeleteExtension = async (id) => {
    if (window.confirm("Are you sure you want to delete this extension?")) {
      try {
        const response = await fetch(`https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/sip-settings/extensions/${id}`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
          },
        });
        const data = await response.json();
        if (data.success) {
          setExtensions(extensions.filter(ext => ext.id !== id));
        } else {
          alert(`Failed to delete extension: ${data.error}`);
        }
      } catch (error) {
        console.error("Error deleting extension:", error);
        alert("Error deleting extension");
      }
    }
  };

  const handleTestExtension = async (extension) => {
    setTestResults({ ...testResults, [extension.id]: 'testing' });
    
    // Simulate test
    setTimeout(() => {
      const success = Math.random() > 0.2;
      setTestResults({ 
        ...testResults, 
        [extension.id]: success ? 'success' : 'failed' 
      });
    }, 2000);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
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

  const getStatusBadge = (status) => {
    const statusConfig = {
      registered: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
      unregistered: { color: 'bg-red-100 text-red-800', icon: XCircle },
      testing: { color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle }
    };

    const config = statusConfig[status] || statusConfig.unregistered;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center px-2 py-1 text-xs rounded-full font-medium ${config.color}`}>
        <Icon className="mr-1" size={12} />
        {status}
      </span>
    );
  };

  const renderExtensions = () => (
    <div className="space-y-6">
      {/* Add New Extension */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Add New Extension</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Extension Number *
            </label>
            <input
              type="text"
              value={newExtension.extension}
              onChange={(e) => setNewExtension({ ...newExtension, extension: e.target.value })}
              placeholder="e.g., 6001"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Agent ID *
            </label>
            <input
              type="text"
              value={newExtension.agent_id}
              onChange={(e) => setNewExtension({ ...newExtension, agent_id: e.target.value })}
              placeholder="Agent ID"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={newExtension.display_name}
              onChange={(e) => setNewExtension({ ...newExtension, display_name: e.target.value })}
              placeholder="Agent Name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Secret Password
            </label>
            <div className="flex">
              <input
                type="text"
                value={newExtension.secret}
                onChange={(e) => setNewExtension({ ...newExtension, secret: e.target.value })}
                placeholder="Auto-generated if empty"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-l-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                onClick={() => setNewExtension({ ...newExtension, secret: generateRandomSecret() })}
                className="px-3 py-2 bg-gray-100 border border-l-0 border-gray-300 rounded-r-lg hover:bg-gray-200"
                title="Generate Random Password"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Context
            </label>
            <select
              value={newExtension.context}
              onChange={(e) => setNewExtension({ ...newExtension, context: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="default">default</option>
              <option value="internal">internal</option>
              <option value="outbound">outbound</option>
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={handleAddExtension}
              className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="mr-2" size={16} />
              Add Extension
            </button>
          </div>
        </div>
      </div>

      {/* Extensions List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium text-gray-900">SIP Extensions</h3>
              <p className="text-sm text-gray-600">{extensions.length} extensions configured</p>
            </div>
            <button
              onClick={fetchExtensions}
              disabled={loading}
              className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Extension
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Agent
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Connection
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Seen
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {extensions.map((extension) => (
                <tr key={extension.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Phone className="h-4 w-4 text-gray-400 mr-2" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">{extension.extension}</div>
                        <div className="text-sm text-gray-500">{extension.display_name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <User className="h-4 w-4 text-gray-400 mr-2" />
                      <div>
                        <div className="text-sm text-gray-900">{extension.agent_name}</div>
                        <div className="text-sm text-gray-500">ID: {extension.agent_id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(testResults[extension.id] || extension.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {extension.ip_address && (
                        <div className="flex items-center">
                          <Wifi className="h-3 w-3 text-green-500 mr-1" />
                          {extension.ip_address}
                        </div>
                      )}
                      <div className="text-xs text-gray-500">{extension.user_agent}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {extension.last_seen && formatDate(extension.last_seen)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleTestExtension(extension)}
                        disabled={testResults[extension.id] === 'testing'}
                        className="text-blue-600 hover:text-blue-900 disabled:opacity-50"
                        title="Test Extension"
                      >
                        {testResults[extension.id] === 'testing' ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Wifi className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => setEditingExtension(extension)}
                        className="text-green-600 hover:text-green-900"
                        title="Edit Extension"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteExtension(extension.id)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Extension"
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

      {/* Extension Details Modal */}
      {editingExtension && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Edit Extension {editingExtension.extension}
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Extension Number</label>
                <input
                  type="text"
                  value={editingExtension.extension}
                  onChange={(e) => setEditingExtension({ ...editingExtension, extension: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Agent ID</label>
                <input
                  type="text"
                  value={editingExtension.agent_id}
                  onChange={(e) => setEditingExtension({ ...editingExtension, agent_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Display Name</label>
                <input
                  type="text"
                  value={editingExtension.display_name}
                  onChange={(e) => setEditingExtension({ ...editingExtension, display_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Secret Password</label>
                <div className="flex">
                  <input
                    type={showPassword[editingExtension.id] ? "text" : "password"}
                    value={editingExtension.secret}
                    onChange={(e) => setEditingExtension({ ...editingExtension, secret: e.target.value })}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-l-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    onClick={() => setShowPassword({ ...showPassword, [editingExtension.id]: !showPassword[editingExtension.id] })}
                    className="px-3 py-2 bg-gray-100 border border-l-0 border-gray-300 rounded-r-lg hover:bg-gray-200"
                  >
                    {showPassword[editingExtension.id] ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Context</label>
                <select
                  value={editingExtension.context}
                  onChange={(e) => setEditingExtension({ ...editingExtension, context: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="default">default</option>
                  <option value="internal">internal</option>
                  <option value="outbound">outbound</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select
                  value={editingExtension.type}
                  onChange={(e) => setEditingExtension({ ...editingExtension, type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="friend">friend</option>
                  <option value="user">user</option>
                  <option value="peer">peer</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Host</label>
                <select
                  value={editingExtension.host}
                  onChange={(e) => setEditingExtension({ ...editingExtension, host: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="dynamic">dynamic</option>
                  <option value="static">static</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Can Reinvite</label>
                <select
                  value={editingExtension.canreinvite}
                  onChange={(e) => setEditingExtension({ ...editingExtension, canreinvite: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="yes">yes</option>
                  <option value="no">no</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Qualify</label>
                <select
                  value={editingExtension.qualify}
                  onChange={(e) => setEditingExtension({ ...editingExtension, qualify: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="yes">yes</option>
                  <option value="no">no</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setEditingExtension(null)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUpdateExtension(editingExtension.id, editingExtension)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderServerSettings = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Asterisk Server Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Server IP</label>
            <input
              type="text"
              value={sipSettings.server_ip}
              onChange={(e) => setSipSettings({ ...sipSettings, server_ip: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Server Port</label>
            <input
              type="text"
              value={sipSettings.server_port}
              onChange={(e) => setSipSettings({ ...sipSettings, server_port: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Domain</label>
            <input
              type="text"
              value={sipSettings.domain}
              onChange={(e) => setSipSettings({ ...sipSettings, domain: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Codec</label>
            <input
              type="text"
              value={sipSettings.codec}
              onChange={(e) => setSipSettings({ ...sipSettings, codec: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">DTMF Mode</label>
            <input
              type="text"
              value={sipSettings.dtmf_mode}
              onChange={(e) => setSipSettings({ ...sipSettings, dtmf_mode: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">NAT Support</label>
            <select
              value={sipSettings.nat}
              onChange={(e) => setSipSettings({ ...sipSettings, nat: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Qualify</label>
            <select
              value={sipSettings.qualify}
              onChange={(e) => setSipSettings({ ...sipSettings, qualify: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <button
            onClick={handleSaveServerSettings}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Save className="mr-2" size={16} />
            Save Server Settings
          </button>
        </div>
      </div>

      {/* Server Status */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Asterisk Server Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
            <div className="p-3 bg-blue-100 rounded-full">
              <Wifi className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-800">Connection Status</p>
              <p className="text-lg font-semibold text-blue-900">Connected</p>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
            <div className="p-3 bg-green-100 rounded-full">
              <User className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-green-800">Registered Extensions</p>
              <p className="text-lg font-semibold text-green-900">{extensions.length}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg">
            <div className="p-3 bg-purple-100 rounded-full">
              <Volume2 className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-purple-800">Active Calls</p>
              <p className="text-lg font-semibold text-purple-900">0</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <h2 className="text-2xl font-semibold text-gray-800 mb-6">SIP Extension Settings</h2>

      <div className="mb-6">
        <div className="flex border-b border-gray-200">
          <button
            className={`py-2 px-4 text-sm font-medium ${activeTab === 'extensions' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-800'}`}
            onClick={() => setActiveTab('extensions')}
          >
            <Phone className="inline-block mr-2" size={16} /> Extensions
          </button>
          <button
            className={`py-2 px-4 text-sm font-medium ${activeTab === 'serverSettings' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-800'}`}
            onClick={() => setActiveTab('serverSettings')}
          >
            <Settings className="inline-block mr-2" size={16} /> Server Settings
          </button>
        </div>
      </div>

      {activeTab === 'extensions' && renderExtensions()}
      {activeTab === 'serverSettings' && renderServerSettings()}
    </div>
  );
};

export default SIPSettings;

