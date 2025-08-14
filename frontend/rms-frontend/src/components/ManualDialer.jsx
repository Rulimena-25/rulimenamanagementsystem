import React, { useState, useEffect } from 'react';
import { Phone, PhoneCall, PhoneOff, Clock, User, Building, Hash } from 'lucide-react';

const ManualDialer = ({ user }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedLead, setSelectedLead] = useState(null);
  const [leads, setLeads] = useState([]);
  const [callStatus, setCallStatus] = useState('idle'); // idle, dialing, connected, ended
  const [callDuration, setCallDuration] = useState(0);
  const [callTimer, setCallTimer] = useState(null);

  useEffect(() => {
    fetchLeads();
  }, []);

  useEffect(() => {
    if (callStatus === 'connected' && !callTimer) {
      const timer = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
      setCallTimer(timer);
    } else if (callStatus !== 'connected' && callTimer) {
      clearInterval(callTimer);
      setCallTimer(null);
    }

    return () => {
      if (callTimer) clearInterval(callTimer);
    };
  }, [callStatus, callTimer]);

  const fetchLeads = async () => {
    try {
      const token = localStorage.getItem('rms_token');
      const headers = {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
      };

      const response = await fetch("https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/leads", { headers });
      
      if (!response.ok) {
        throw new Error('Failed to fetch leads');
      }
      
      const data = await response.json();
      const leadsArray = Array.isArray(data) ? data : [];
      setLeads(leadsArray.filter(lead => lead.status === 'new' || lead.status === 'callback'));
    } catch (error) {
      console.error('Error fetching leads:', error);
      setLeads([]); // Set empty array on error to prevent filter errors
    }
  };

  const handleNumberInput = (digit) => {
    if (phoneNumber.length < 15) {
      setPhoneNumber(prev => prev + digit);
    }
  };

  const handleClearNumber = () => {
    setPhoneNumber('');
  };

  const handleBackspace = () => {
    setPhoneNumber(prev => prev.slice(0, -1));
  };

  const handleCall = async () => {
    if (!phoneNumber && !selectedLead) return;

    const numberToCall = phoneNumber || selectedLead?.phone_number;
    
    try {
      setCallStatus('dialing');
      setCallDuration(0);

      // Simulate API call to initiate call
      const response = await fetch("https://3000-ifldnxsdkrp3thqhq4wm3-4d4b7aa7.manus.computer/api/dialer/manual-call", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("rms_token")}`,
        },
        body: JSON.stringify({
          leadId: selectedLead?.id,
          agentId: user.agent_id, // Use actual agent ID from user object
          phoneNumber: numberToCall,
        }),
      });

      if (response.ok) {
        // Simulate call connection after 2 seconds
        setTimeout(() => {
          setCallStatus('connected');
        }, 2000);
      } else {
        setCallStatus('idle');
        alert('Failed to initiate call');
      }
    } catch (error) {
      console.error('Error making call:', error);
      setCallStatus('idle');
      alert('Error making call');
    }
  };

  const handleEndCall = () => {
    setCallStatus('ended');
    setTimeout(() => {
      setCallStatus('idle');
      setCallDuration(0);
      setPhoneNumber('');
      setSelectedLead(null);
    }, 1000);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatPhoneNumber = (number) => {
    if (!number) return '';
    // Format Indonesian phone numbers
    if (number.startsWith('628')) {
      return `+${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 9)} ${number.slice(9)}`;
    }
    return number;
  };

  const dialpadNumbers = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['*', '0', '#']
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Manual Dialer</h1>
        <p className="text-gray-600">Make calls manually with full control</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Dialer Section */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Phone className="mr-2" size={20} />
            Dialer
          </h2>

          {/* Phone Number Display */}
          <div className="mb-6">
            <div className="bg-gray-100 rounded-lg p-4 text-center">
              <div className="text-2xl font-mono text-gray-800 min-h-[2rem]">
                {formatPhoneNumber(phoneNumber) || 'Enter number...'}
              </div>
            </div>
          </div>

          {/* Call Status */}
          {callStatus !== 'idle' && (
            <div className="mb-4 p-4 rounded-lg bg-blue-50 border border-blue-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {callStatus === 'dialing' && (
                    <>
                      <div className="animate-pulse bg-yellow-500 rounded-full w-3 h-3 mr-2"></div>
                      <span className="text-yellow-700 font-medium">Dialing...</span>
                    </>
                  )}
                  {callStatus === 'connected' && (
                    <>
                      <div className="bg-green-500 rounded-full w-3 h-3 mr-2"></div>
                      <span className="text-green-700 font-medium">Connected</span>
                    </>
                  )}
                  {callStatus === 'ended' && (
                    <>
                      <div className="bg-red-500 rounded-full w-3 h-3 mr-2"></div>
                      <span className="text-red-700 font-medium">Call Ended</span>
                    </>
                  )}
                </div>
                {callStatus === 'connected' && (
                  <div className="flex items-center text-blue-700">
                    <Clock size={16} className="mr-1" />
                    <span className="font-mono">{formatTime(callDuration)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Dialpad */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            {dialpadNumbers.flat().map((digit) => (
              <button
                key={digit}
                onClick={() => handleNumberInput(digit)}
                disabled={callStatus === 'connected'}
                className="bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg p-4 text-xl font-semibold text-gray-800 transition-colors"
              >
                {digit}
              </button>
            ))}
          </div>

          {/* Control Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleBackspace}
              disabled={callStatus !== 'idle'}
              className="flex-1 bg-gray-500 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg py-3 px-4 font-medium transition-colors"
            >
              ⌫
            </button>
            <button
              onClick={handleClearNumber}
              disabled={callStatus !== 'idle'}
              className="flex-1 bg-gray-500 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg py-3 px-4 font-medium transition-colors"
            >
              Clear
            </button>
          </div>

          {/* Call/End Call Buttons */}
          <div className="mt-4">
            {callStatus === 'idle' ? (
              <button
                onClick={handleCall}
                disabled={!phoneNumber && !selectedLead}
                className="w-full bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg py-4 px-6 font-medium flex items-center justify-center transition-colors"
              >
                <PhoneCall className="mr-2" size={20} />
                Call
              </button>
            ) : (
              <button
                onClick={handleEndCall}
                disabled={callStatus === 'ended'}
                className="w-full bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg py-4 px-6 font-medium flex items-center justify-center transition-colors"
              >
                <PhoneOff className="mr-2" size={20} />
                End Call
              </button>
            )}
          </div>
        </div>

        {/* Lead Selection Section */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <User className="mr-2" size={20} />
            Select Lead
          </h2>

          {selectedLead && (
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="font-medium text-blue-900 mb-2">Selected Lead</h3>
              <div className="space-y-1 text-sm">
                <div className="flex items-center">
                  <User size={14} className="mr-2 text-blue-600" />
                  <span>Customer: {selectedLead.customer_id}</span>
                </div>
                <div className="flex items-center">
                  <Building size={14} className="mr-2 text-blue-600" />
                  <span>Product: {selectedLead.product_id}</span>
                </div>
                <div className="flex items-center">
                  <Phone size={14} className="mr-2 text-blue-600" />
                  <span>Phone: {formatPhoneNumber(selectedLead.phone_number)}</span>
                </div>
                {selectedLead.phone_number_2 && (
                  <div className="flex items-center">
                    <Phone size={14} className="mr-2 text-blue-600" />
                    <span>Alt Phone: {formatPhoneNumber(selectedLead.phone_number_2)}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <Hash size={14} className="mr-2 text-blue-600" />
                  <span>Priority: {selectedLead.priority}</span>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedLead(null);
                  setPhoneNumber('');
                }}
                disabled={callStatus !== 'idle'}
                className="mt-2 text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Clear Selection
              </button>
            </div>
          )}

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {leads.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <User size={48} className="mx-auto mb-2 opacity-50" />
                <p>No leads available for calling</p>
              </div>
            ) : (
              leads.map((lead) => (
                <div
                  key={lead.id}
                  onClick={() => {
                    if (callStatus === 'idle') {
                      setSelectedLead(lead);
                      setPhoneNumber(lead.phone_number);
                    }
                  }}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedLead?.id === lead.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  } ${callStatus !== 'idle' ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-medium text-gray-900">{lead.customer_id}</div>
                      <div className="text-sm text-gray-600">{lead.product_id}</div>
                      <div className="text-sm text-gray-600">{formatPhoneNumber(lead.phone_number)}</div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2 py-1 text-xs rounded-full ${
                        lead.status === 'new' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {lead.status}
                      </span>
                      <div className="text-xs text-gray-500 mt-1">
                        Priority: {lead.priority}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManualDialer;

