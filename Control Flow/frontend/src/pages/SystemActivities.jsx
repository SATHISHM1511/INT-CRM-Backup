// src/pages/SystemActivities.jsx
import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import { Building2, User, Code, LogIn, Search, Filter, ChevronLeft, ChevronRight, Download, AlertCircle, CheckCircle, Info, Clock, MapPin, Monitor, Globe, Shield, TrendingUp, Activity } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { socket } from '../services/socket';
import { fetchWithAuth } from '../utils/api';

// =====================================================
// DATA HOOK
// =====================================================



// =====================================================
// REUSABLE UI COMPONENTS (Page Specific)
// =====================================================

const StatusChip = ({ status, type = 'severity' }) => {
  if (type === 'severity') {
    const variantMap = {
      'Info': 'neutral',
      'Warning': 'warning',
      'Critical': 'error',
      'High': 'error',
      'Medium': 'warning',
      'Low': 'success'
    };
    return <Badge variant={variantMap[status] || 'default'}>{status}</Badge>;
  }

  if (type === 'login') {
    const normalized = (status || '').toUpperCase();
    const variantMap = {
      'SUCCESS': 'success',
      'BLOCKED': 'error',
      'FAILED': 'warning',
      'PENDING': 'warning',
    };
    return <Badge variant={variantMap[normalized] || 'neutral'}>{status}</Badge>;
  }

  if (type === 'method') {
    const variantMap = {
      'GET': 'default',
      'POST': 'success',
      'PUT': 'warning',
      'DELETE': 'error'
    };
    return <Badge variant={variantMap[status] || 'neutral'}>{status}</Badge>;
  }

  if (type === 'statusCode') {
    const code = parseInt(status);
    let variant = 'default';
    if (code >= 200 && code < 300) variant = 'success';
    else if (code >= 300 && code < 400) variant = 'default';
    else if (code >= 400 && code < 500) variant = 'warning';
    else if (code >= 500) variant = 'error';
    return <Badge variant={variant}>{status}</Badge>;
  }

  return <Badge>{status}</Badge>;
};

const SearchBar = ({ value, onChange, placeholder = 'Search...' }) => (
  <div className="relative flex-1 min-w-[200px]">
    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={20} />
    <input
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary placeholder-text-muted focus:border-teal outline-none"
    />
  </div>
);

const DropdownFilter = ({ label, value, onChange, options }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal [&>option]:text-navy"
  >
    <option value="all">{label}</option>
    {options.map(opt => (
      <option key={opt.value} value={opt.value}>{opt.label}</option>
    ))}
  </select>
);

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const pageNumbers = [];
  const maxShow = 5;
  let start = Math.max(1, currentPage - Math.floor(maxShow / 2));
  let end = Math.min(totalPages, start + maxShow - 1);
  if (end - start + 1 < maxShow) {
    start = Math.max(1, end - maxShow + 1);
  }
  for (let i = start; i <= end; i++) pageNumbers.push(i);

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between mt-6 flex-wrap gap-2">
      <span className="text-sm text-text-muted font-medium">
        Page {currentPage} of {totalPages || 1}
      </span>
      <div className="flex gap-2">
        <button
          className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft size={20} />
        </button>
        {pageNumbers.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`px-3 py-1 rounded-lg font-semibold ${p === currentPage ? "bg-teal text-white" : "bg-white/5 text-text-secondary hover:bg-white/10"}`}
          >
            {p}
          </button>
        ))}
        <button
          className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
          disabled={currentPage === totalPages || totalPages === 0}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
};

const LogDetailModal = ({ isOpen, onClose, log }) => {
  if (!isOpen || !log) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
      <Card className="max-w-2xl w-full !p-0 overflow-hidden" glow>
        <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
          <h3 className="text-2xl font-bold text-text-primary">Log Details</h3>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary">
            <Clock size={24} />
          </button>
        </div>
        <div className="space-y-3 p-6 max-h-[70vh] overflow-y-auto">
          {/* Standard Fields */}
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Action:</span>
            <span className="text-text-secondary font-mono text-sm">{log.action_type}</span>
          </div>
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Description:</span>
            <span className="text-text-secondary font-mono text-sm">{log.description}</span>
          </div>
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Severity:</span>
            <span className="text-text-secondary font-mono text-sm">{log.severity}</span>
          </div>
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Name:</span>
            <span className="text-text-secondary font-mono text-sm">{log.name}</span>
          </div>
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Actor:</span>
            <span className="text-text-secondary font-mono text-sm">{log.actor}</span>
          </div>

          {/* Metadata Fields */}
          {log.metadata && Object.entries(log.metadata).map(([key, value]) => (
            <div key={key} className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="font-bold text-text-primary capitalize">{key.replace(/_/g, ' ')}:</span>
              <span className="text-text-secondary font-mono text-sm">{typeof value === 'object' ? JSON.stringify(value) : value}</span>
            </div>
          ))}

          {/* Timestamp */}
          <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="font-bold text-text-primary">Timestamp:</span>
            <span className="text-text-secondary font-mono text-sm">{new Date(log.created_at).toLocaleString()}</span>
          </div>

        </div>
      </Card>
    </div>
  );
};

// =====================================================
// PAGE 1: COMPANY-LEVEL logs
// =====================================================

const CompanyLogs = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [logs, setLogs] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetchWithAuth(`/super-admin/activities/company-logs?page=${currentPage}&limit=5`)
      .then(res => {
        if (res && res.data) {
          setLogs(res.data);
          setTotalPages(res.totalPages || 1);
        } else if (Array.isArray(res)) {
          setLogs(res);
        }
      })
      .catch(err => console.error("Failed to load company logs", err))
      .finally(() => setLoading(false));
  }, [currentPage]);

  const filteredLogs = logs.filter(log => {
    const matchSearch = log.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action_type?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSeverity = severityFilter === 'all' || log.severity === severityFilter;
    return matchSearch && matchSeverity;
  });

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col xl:flex-row gap-4 mb-6">
          <SearchBar
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search company logs..."
          />
          <div className="flex gap-4 flex-wrap">
            <DropdownFilter
              label="All Severities"
              value={severityFilter}
              onChange={setSeverityFilter}
              options={[
                { value: 'Info', label: 'Info' },
                { value: 'Warning', label: 'Warning' },
                { value: 'Critical', label: 'Critical' }
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-white/10">
                <th className="py-3 px-4 font-bold text-text-secondary">Company</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Action</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Description</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Name</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Performed By</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Timestamp</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Severity</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 && (
                <tr><td colSpan={7} className="p-4 text-center text-text-muted">Loading...</td></tr>
              )}
              {!loading && filteredLogs.length === 0 && (
                <tr><td colSpan={7} className="p-4 text-center text-text-muted">No logs found.</td></tr>
              )}
              {filteredLogs.map(log => (
                <tr
                  key={log.id}
                  className="border-b border-white/10 hover:bg-white/5 transition-colors cursor-pointer"
                  onClick={() => setSelectedLog(log)}
                >
                  <td className="py-3 px-4">
                    <div>
                      <p className="font-semibold text-text-primary">{log.metadata?.company_name || "N/A"}</p>
                      {/* <p className="text-xs text-text-muted">{log.metadata?.company_id || ""}</p> */}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-semibold text-teal">{log.action_type}</td>
                  <td className="py-3 px-4 text-text-secondary truncate max-w-xs">{log.description}</td>
                  <td className="py-3 px-4 text-text-primary">{log.name}</td>
                  <td className="py-3 px-4 text-text-muted">{log.actor}</td>
                  <td className="py-3 px-4 text-text-muted">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="py-3 px-4">
                    <StatusChip status={log.severity} type="severity" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </Card>
      <LogDetailModal isOpen={!!selectedLog} onClose={() => setSelectedLog(null)} log={selectedLog} />
    </div>
  );
};



// =====================================================
// PAGE 4: LOGIN HISTORY
// =====================================================

const LoginHistory = () => {
  const [logs, setLogs] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchWithAuth(`/super-admin/activities/login-history?page=${currentPage}&limit=5`)
      .then(res => {
        // Handle object response { data, currentPage, totalPages, totalRecords }
        if (res && res.data) {
          setLogs(res.data);
          setTotalPages(res.totalPages || 1);
        } else if (Array.isArray(res)) {
          // Fallback if backend not updated yet
          setLogs(res);
        }
      })
      .catch(err => console.error("Failed to load login history", err))
      .finally(() => setLoading(false));
  }, [currentPage]);

  const formatTime = (isoString) => {
    if (!isoString) return "-";
    const d = new Date(isoString);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const time = d.toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true });
    return `${dd}-${mm}-${yyyy} ${time}`;
  };

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="text-xl font-bold text-text-primary mb-4">Auth / Login Events</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-white/10">
                <th className="py-3 px-4 font-bold text-text-secondary">User</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Action</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Meta (IP/Device)</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Status</th>
                <th className="py-3 px-4 font-bold text-text-secondary">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 && (
                <tr><td colSpan={5} className="p-4 text-center text-text-muted">Loading...</td></tr>
              )}
              {!loading && logs.length === 0 && (
                <tr><td colSpan={5} className="p-4 text-center text-text-muted">No login logs found.</td></tr>
              )}
              {logs.map(log => (
                <tr key={log.created_at + log.user_name} className="border-b border-white/10 hover:bg-white/5 transition-colors">
                  <td className="py-3 px-4 font-semibold text-text-primary">{log.user_name || "Unknown"}</td>
                  <td className="py-3 px-4 text-teal">{log.reason}</td>
                  <td className="py-3 px-4 text-text-muted text-sm font-mono">
                    {log.fingerprint_attempt || "N/A"}
                  </td>
                  <td className="py-3 px-4">
                    <StatusChip status={log.status} type="login" />
                  </td>
                  <td className="py-3 px-4 text-text-muted">{formatTime(log.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination Controls */}
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </Card>
    </div>
  );
};

// =====================================================
// MAIN APP
// =====================================================

export default function SystemActivities() {
  const [activeTab, setActiveTab] = useState('company');

  const renderPage = () => {
    switch (activeTab) {
      case 'company': return <CompanyLogs />;
      case 'login': return <LoginHistory />;
      default: return <CompanyLogs />;
    }
  };

  const getPageInfo = () => {
    const pages = {
      company: { title: 'Company Logs', subtitle: 'Track company account activities and changes' },
      login: { title: 'Login History', subtitle: 'Analyze authentication attempts and patterns' }
    };
    return pages[activeTab];
  };

  const tabs = [
    { id: 'company', label: 'Company Logs', icon: Building2 },
    { id: 'login', label: 'Login History', icon: LogIn }
  ];

  return (
    <DashboardLayout title="Activity Monitoring" subtitle="Comprehensive view of all system events and user actions.">
      <div className="space-y-6">
        {/* Horizontal Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === tab.id
                  ? 'bg-teal text-white shadow-lg'
                  : 'bg-white/10 text-gray-400 hover:text-white hover:bg-white/20'
                  }`}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-[500px]">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-text-primary">{getPageInfo().title}</h2>
            <p className="text-text-muted">{getPageInfo().subtitle}</p>
          </div>
          {renderPage()}
        </div>
      </div>
    </DashboardLayout>
  );
}