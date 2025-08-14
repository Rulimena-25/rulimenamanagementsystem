import React, { useState } from 'react';
import { Button } from '@/components/ui/button.jsx';
import { 
  LayoutDashboard, 
  Target, 
  Users, 
  Settings,
  Menu,
  X,
  Phone,
  Database,
  Mic,
  PhoneCall,
  LogOut,
  User
} from 'lucide-react';

const Navigation = ({ currentView, onViewChange, user, onLogout }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'supervisor', label: 'Supervisor', icon: Settings },
    { id: 'campaigns', label: 'Campaigns', icon: Target },
    { id: 'agents', label: 'Agents', icon: Users },
    { id: 'manual-dialer', label: 'Manual Dialer', icon: Phone },
    { id: 'data-tables', label: 'Data Tables', icon: Database },
    { id: 'recording-reporting', label: 'Recording & Reports', icon: Mic },
    { id: 'sip-settings', label: 'SIP Settings', icon: PhoneCall },
  ];

  const handleViewChange = (viewId) => {
    onViewChange(viewId);
    setIsMobileMenuOpen(false);
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      onLogout();
    }
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <div className="lg:hidden fixed top-4 left-4 z-50">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="bg-white shadow-lg"
        >
          {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation Sidebar */}
      <div className={`
        fixed top-0 left-0 h-full w-64 bg-white shadow-xl z-40 transform transition-transform duration-300 ease-in-out
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:shadow-none
      `}>
        <div className="p-6">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">RMS.io</h2>
          <p className="text-sm text-slate-600 mb-8">Admin Portal</p>
          
          {/* User Info */}
          {user && (
            <div className="mb-6 p-3 bg-purple-50 rounded-lg">
              <div className="flex items-center">
                <div className="h-8 w-8 bg-purple-600 rounded-full flex items-center justify-center mr-3">
                  <User className="h-4 w-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{user.username}</p>
                  <p className="text-xs text-slate-600">Administrator</p>
                </div>
              </div>
            </div>
          )}
          
          <nav className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              
              return (
                <Button
                  key={item.id}
                  variant={isActive ? "default" : "ghost"}
                  className={`w-full justify-start ${
                    isActive 
                      ? 'bg-blue-600 text-white hover:bg-blue-700' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  onClick={() => handleViewChange(item.id)}
                >
                  <Icon className="h-4 w-4 mr-3" />
                  {item.label}
                </Button>
              );
            })}
          </nav>

          {/* Logout Button */}
          {user && (
            <div className="mt-8 pt-6 border-t border-slate-200">
              <Button
                variant="ghost"
                className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4 mr-3" />
                Logout
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
};

export default Navigation;

