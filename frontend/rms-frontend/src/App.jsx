import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard.jsx';
import SupervisorDashboard from './components/SupervisorDashboard.jsx';
import CampaignManager from './components/CampaignManager.jsx';
import Navigation from './components/Navigation.jsx';
import AgentNavigation from './components/AgentNavigation.jsx';
import ManualDialer from './components/ManualDialer.jsx';
import DataTables from './components/DataTables.jsx';
import RecordingReporting from './components/RecordingReporting.jsx';
import SIPSettings from './components/SIPSettings.jsx';
import Login from './components/Login.jsx';
import './App.css';

function App() {
  const [currentView, setCurrentView] = useState('dashboard');
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check for existing authentication on app load
  useEffect(() => {
    const storedToken = localStorage.getItem('rms_token');
    const storedUser = localStorage.getItem('rms_user');
    
    if (storedToken && storedUser) {
      try {
        const userData = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(userData);
        
        // Set default view based on role
        if (userData.role === 'agent') {
          setCurrentView('agent-dashboard');
        } else {
          setCurrentView('dashboard');
        }
      } catch (error) {
        console.error('Error parsing stored user data:', error);
        localStorage.removeItem('rms_token');
        localStorage.removeItem('rms_user');
      }
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    
    // Set default view based on role
    if (userData.role === 'agent') {
      setCurrentView('agent-dashboard');
    } else {
      setCurrentView('dashboard');
    }
  };

  const handleLogout = async () => {
    try {
      // Call logout API if token exists
      if (token) {
        await fetch("https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/auth/logout", {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
      }
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Clear local storage and state
      localStorage.removeItem('rms_token');
      localStorage.removeItem('rms_user');
      setUser(null);
      setToken(null);
      setCurrentView('dashboard');
    }
  };

  const renderCurrentView = () => {
    // Agent views
    if (user?.role === 'agent') {
      switch (currentView) {
        case 'agent-dashboard':
          return <Dashboard />;
        case 'manual-dialer':
          return <ManualDialer user={user} />;
        case 'turbo-dialer':
          return <div className="p-6"><h1 className="text-2xl font-bold">Turbo Dialer</h1><p>Turbo dialer interface for agents...</p></div>;
        case 'predictive-dialer':
          return <div className="p-6"><h1 className="text-2xl font-bold">Predictive Dialer</h1><p>Predictive dialer interface for agents...</p></div>;
        case 'agent-reports':
          return <div className="p-6"><h1 className="text-2xl font-bold">My Reports</h1><p>Agent activity reports...</p></div>;
        default:
          return <Dashboard />;
      }
    }
    
    // Admin views
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'supervisor':
        return <SupervisorDashboard />;
      case 'campaigns':
        return <CampaignManager />;
      case 'agents':
        return <Dashboard />; // For now, use Dashboard for agents view
      case 'manual-dialer':
        return <ManualDialer user={user} />;
      case 'data-tables':
        return <DataTables />;
      case 'recording-reporting':
        return <RecordingReporting />;
      case 'sip-settings':
        return <SIPSettings />;
      default:
        return <Dashboard />;
    }
  };

  // Show loading spinner
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Show login if not authenticated
  if (!user || !token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Render appropriate navigation based on user role */}
      {user.role === 'agent' ? (
        <AgentNavigation 
          currentView={currentView} 
          onViewChange={setCurrentView}
          user={user}
          onLogout={handleLogout}
        />
      ) : (
        <Navigation 
          currentView={currentView} 
          onViewChange={setCurrentView}
          user={user}
          onLogout={handleLogout}
        />
      )}
      
      <div className="flex-1 lg:ml-0">
        {renderCurrentView()}
      </div>
    </div>
  );
}

export default App;
