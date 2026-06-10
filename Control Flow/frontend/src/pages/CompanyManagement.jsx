// src/pages/CompanyManagement.jsx

import React, { useState, useEffect } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import {
  Building2,
  Users,
  Activity,
  Plus,
  Trash2,
  Edit,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  AlertCircle,
  BarChart3,
  TrendingUp,
  Database,
  Clock,
  Mail,
  Globe,
  Calendar,
  Eye
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { socket } from '../services/socket';
import { fetchWithAuth } from '../utils/api';

// =====================================================
// REUSABLE UI COMPONENTS (Page Specific)
// =====================================================

const Toggle = ({ enabled, onChange, label }) => (
  <div className="flex items-center gap-3">
    {label && <span className="font-semibold text-text-primary">{label}</span>}
    <button
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal ${enabled ? 'bg-teal' : 'bg-gray-400'
        }`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'
        }`} />
    </button>
  </div>
);

const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
      <div className="max-w-md w-full glass-card !p-0 overflow-hidden">
        <div className="flex justify-between items-center p-5 border-b border-white/10">
          <h3 className="text-xl font-bold text-text-primary">{title}</h3>
          <button onClick={onClose} className="text-text-muted hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
};

const StatusChip = ({ status }) => {
  // Map status to badge variant
  const variant = {
    Active: "success",
    Suspended: "error",
    Pending: "warning"
  }[status] || "default";

  return <Badge variant={variant}>{status}</Badge>;
};

// =====================================================
// PAGE 1: VIEW ALL COMPANIES
// =====================================================

const ViewAllCompanies = ({ companies, onViewDetails }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Filter logic
  const filteredCompanies = companies.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || (c.status || 'Active').toLowerCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <Card className="!p-0 overflow-hidden">
        <div className="p-5 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between items-center bg-white/5">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
            <input
              type="text"
              placeholder="Search companies..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary placeholder-text-muted focus:border-teal outline-none"
            />
          </div>

          <div className="flex gap-3 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal w-full md:w-auto"
            >
              <option value="all" className="text-black">All Status</option>
              <option value="active" className="text-black">Active</option>
              <option value="suspended" className="text-black">Suspended</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-text-secondary">
              <tr>
                <th className="py-4 px-6 font-bold">Company</th>
                <th className="py-4 px-6 font-bold">Industry</th>
                <th className="py-4 px-6 font-bold">Admin Email</th>
                <th className="py-4 px-6 font-bold">Plan</th>
                <th className="py-4 px-6 font-bold">Status</th>
                <th className="py-4 px-6 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCompanies.map(company => (
                <tr key={company.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="py-4 px-6 font-semibold text-text-primary">{company.name}</td>
                  <td className="py-4 px-6 text-text-secondary">{company.industry || "N/A"}</td>
                  <td className="py-4 px-6 text-text-secondary">{company.email}</td>
                  <td className="py-4 px-6">
                    <Badge variant="default">{company.plan || "Basic"}</Badge>
                  </td>
                  <td className="py-4 px-6">
                    <StatusChip status={company.status} />
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex gap-2">
                      <button
                        className="p-2 hover:bg-teal/10 rounded-lg text-teal transition-colors"
                        title="View"
                        onClick={() => onViewDetails(company)}
                      >
                        <Eye size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredCompanies.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-text-muted">No companies found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// =====================================================
// PAGE 2: ADD / REMOVE COMPANIES
// =====================================================

const AddRemoveCompanies = ({ companies }) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', industry: '', domain: '', plan: 'Basic' });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email) return alert("Name/Email required");
    try {
      await fetchWithAuth("/companies", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: '', email: '', industry: '', domain: '', plan: 'Basic' });
      alert("Company added!");
    } catch (err) {
      alert("Failed to add company");
    }
  };

  const handleDelete = async () => {
    if (!selectedCompany) return;
    try {
      await fetchWithAuth(`/companies/${selectedCompany.id}`, { method: "DELETE" });
      alert("Company deleted");
      setShowDeleteModal(false);
    } catch (err) {
      alert("Failed to delete");
    }
  };

  return (
    <div className="space-y-6">
      <Card glow>
        <h3 className="text-xl font-bold text-text-primary mb-6 flex items-center gap-2">
          <Plus className="text-teal" size={24} />
          Add New Company
        </h3>

        <form className="space-y-4" onSubmit={handleAdd}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-text-primary mb-1">Company Name</label>
              <input
                type="text"
                value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Enter company name"
                className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-text-primary mb-1">Admin Email</label>
              <input
                type="email"
                value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="admin@company.com"
                className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-text-primary mb-1">Industry</label>
              <input
                type="text"
                value={form.industry} onChange={e => setForm({ ...form, industry: e.target.value })}
                placeholder="e.g., Technology"
                className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-text-primary mb-1">Subscription Plan</label>
              <select
                value={form.plan} onChange={e => setForm({ ...form, plan: e.target.value })}
                className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors">
                <option className="text-black">Basic</option>
                <option className="text-black">Pro</option>
                <option className="text-black">Enterprise</option>
              </select>
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <Button variant="primary" icon={Check} type="submit">Add Company</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h3 className="text-xl font-bold text-text-primary mb-6 flex items-center gap-2">
          <Trash2 className="text-red-500" size={24} />
          Remove Companies
        </h3>

        <div className="space-y-3">
          {companies.map(company => (
            <div key={company.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <div>
                <p className="font-bold text-text-primary">{company.name}</p>
                <p className="text-sm text-text-muted">{company.email}</p>
              </div>
              <Button variant="danger" icon={Trash2} onClick={() => { setSelectedCompany(company); setShowDeleteModal(true); }}>
                Delete
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Confirm Deletion"
      >
        <div className="space-y-4 text-center">
          <p className="text-text-muted mt-2">
            Are you sure you want to delete <strong>{selectedCompany?.name}</strong>?
          </p>
          <div className="flex gap-3 pt-2">
            <Button variant="danger" className="flex-1" icon={Trash2} onClick={handleDelete}>Delete</Button>
            <Button variant="ghost" className="flex-1" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// =====================================================
// PAGE 3: COMPANY STATUS MANAGEMENT
// =====================================================

const StatusManagement = ({ companies }) => {
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);

  const toggleStatus = async (company) => {
    const newStatus = company.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await fetchWithAuth(`/companies/${company.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });
    } catch (err) {
      alert("Failed to update status");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {companies.map(company => (
          <Card key={company.id} glow={company.status === 'Active'}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-text-primary">{company.name}</h3>
                <p className="text-sm text-text-muted mt-1">ID: #{company.id}</p>
              </div>
              <StatusChip status={company.status} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="font-semibold text-text-primary text-sm">Active Status</span>
              <Toggle
                enabled={company.status === 'Active'}
                onChange={() => toggleStatus(company)}
              />
            </div>
          </Card>
        ))}
      </div>


      <Modal
        isOpen={showReasonModal}
        onClose={() => setShowReasonModal(false)}
        title="Suspend Company"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-text-primary mb-2">Suspension Reason</label>
            <textarea
              className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal"
              rows="4"
              placeholder="Enter reason for suspension..."
            ></textarea>
          </div>

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1">Suspend</Button>
            <Button variant="ghost" className="flex-1" onClick={() => setShowReasonModal(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </div >
  );
};

// =====================================================
// PAGE 4: COMPANY DETAILS
// =====================================================

const CompanyDetails = ({ company }) => {
  if (!company || !company.name) return <div className="text-text-muted">Select a company to view details.</div>;

  // State for edit mode
  const [isEditing, setIsEditing] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState('');
  const [formData, setFormData] = React.useState({
    name: '',
    industry: '',
    email: '',
    domain: '',
    plan: '',
  });

  // Load initial data
  useEffect(() => {
    if (company) {
      setFormData({
        name: company.name || '',
        industry: company.industry || '',
        email: company.email || '',
        domain: company.domain || '',
        plan: company.plan || 'Basic',
      });
    }
    // Clear success message when switching companies
    setSuccessMessage('');
  }, [company]);

  const handleSave = async () => {
    try {
      if (!formData.name || !formData.email) return;

      await fetchWithAuth(`/companies/${company.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          industry: formData.industry,
          plan: formData.plan
        }),
      });
      setIsEditing(false);
      setSuccessMessage("Company details updated successfully");
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error("Failed to update company", err);
    }
  };

  const teamMembers = [
    { name: 'John Smith', role: 'Admin', email: company.email || 'admin@company.com' },
  ];

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="fixed top-8 right-8 z-50 bg-teal text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-right-10 border border-white/20">
          <div className="p-1 bg-white/20 rounded-full">
            <Check size={18} />
          </div>
          <span className="font-bold text-sm tracking-wide">{successMessage}</span>
        </div>
      )}
      <Card glow>
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal to-blue-500 flex items-center justify-center shadow-lg shadow-teal/20">
            <Building2 size={32} className="text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              {isEditing ? (
                <input
                  className="text-2xl font-bold text-text-primary bg-white/10 px-2 rounded outline-none border border-transparent focus:border-teal"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
              ) : (
                <h2 className="text-2xl font-bold text-text-primary">{company.name}</h2>
              )}
              <StatusChip status={company.status} />
            </div>
            {isEditing ? (
              <input
                className="text-text-muted bg-white/10 px-2 rounded outline-none border border-transparent focus:border-teal mt-1"
                value={formData.industry}
                placeholder="Industry"
                onChange={e => setFormData({ ...formData, industry: e.target.value })}
              />
            ) : (
              <p className="text-text-muted">{company.industry || "Industry N/A"}</p>
            )}
          </div>
          <Button
            variant={isEditing ? "success" : "primary"}
            icon={isEditing ? Check : Edit}
            onClick={isEditing ? handleSave : () => setIsEditing(true)}
          >
            {isEditing ? "Save Changes" : "Edit"}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-bold text-text-primary mb-4">Company Information</h3>
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-colors">
              <Mail size={20} className="text-teal" />
              <div>
                <p className="text-xs font-bold text-text-muted uppercase">Admin Email</p>
                {isEditing ? (
                  <input
                    className="font-semibold text-text-primary bg-white/10 px-2 py-0.5 rounded outline-none border border-transparent focus:border-teal w-full"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                  />
                ) : (
                  <p className="font-semibold text-text-primary">{company.email}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-colors">
              <Globe size={20} className="text-teal" />
              <div>
                <p className="text-xs font-bold text-text-muted uppercase">Domain</p>
                {isEditing ? (
                  <input
                    className="font-semibold text-text-primary bg-white/10 px-2 py-0.5 rounded outline-none border border-transparent focus:border-teal w-full"
                    value={formData.domain}
                    placeholder="e.g. company.com"
                    onChange={e => setFormData({ ...formData, domain: e.target.value })}
                  />
                ) : (
                  <p className="font-semibold text-text-primary">{company.domain || "N/A"}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-colors">
              <Calendar size={20} className="text-teal" />
              <div>
                <p className="text-xs font-bold text-text-muted uppercase">Joined Date</p>
                <p className="font-semibold text-text-primary">{company.joined_at ? new Date(company.joined_at).toLocaleDateString() : 'N/A'}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-colors">
              <Building2 size={20} className="text-teal" />
              <div>
                <p className="text-xs font-bold text-text-muted uppercase">Subscription Plan</p>
                {isEditing ? (
                  <select
                    className="bg-white/10 text-white px-2 py-1 rounded outline-none border border-transparent focus:border-teal"
                    value={formData.plan}
                    onChange={e => setFormData({ ...formData, plan: e.target.value })}
                  >
                    {/* <option value="Basic">Basic</option>
                    <option value="Pro">Pro</option>
                    <option value="Enterprise">Enterprise</option> */}
                    <option className="text-black">Basic</option>
                <option className="text-black">Pro</option>
                <option className="text-black">Enterprise</option>
                  </select>
                ) : (
                  <Badge variant="default">{company.plan}</Badge>
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold text-text-primary mb-4">Billing Summary</h3>
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-teal/5 border border-teal/10">
              <p className="text-sm text-text-secondary font-medium">Monthly Cost</p>
              <p className="text-2xl font-bold text-teal">{company.plan === 'Enterprise' ? '$100' : company.plan === 'Pro' ? '$75' : '$30'}/mo</p>
            </div>

            <div className="p-4 rounded-xl bg-gold/5 border border-gold/10">
              <p className="text-sm text-text-secondary font-medium">Next Billing Date</p>
              <p className="text-lg font-bold text-text-primary">Unknown</p>
            </div>

            <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
              <div className="flex justify-between items-center">
                <p className="text-sm text-text-secondary font-medium">Payment Status</p>
                <Badge variant="success">Up to date</Badge>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
            <Users className="text-teal" size={20} />
            Team Members
          </h3>
          <div className="space-y-3">
            {teamMembers.map((member, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white/5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-text-primary">{member.name}</p>
                  <p className="text-xs text-text-muted">{member.email}</p>
                </div>
                <Badge variant="neutral">{member.role}</Badge>
              </div>
            ))}
            <div className="text-sm text-text-muted italic mt-2">More members fetch not implemented.</div>
          </div>
        </Card>

        <Card>
          <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
            <Activity className="text-gold" size={20} />
            Recent Activity
          </h3>
          <div className="text-sm text-text-muted">Activity logs for specific company not yet linked.</div>
        </Card>
      </div>
    </div>
  );
};

// =====================================================
// PAGE 5: USAGE ANALYTICS
// =====================================================

const UsageAnalytics = ({ company }) => {
  const stats = [
    { label: 'Active Users', value: company?.users_count || 0, icon: Users, color: 'text-teal' },
    { label: 'API Calls (Monthly)', value: '0', icon: Activity, color: 'text-gold' },
    { label: 'Storage Used', value: '0 GB', icon: Database, color: 'text-teal' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <Card key={idx} className="hover:scale-105 transition-transform">
              <div className="flex items-start justify-between mb-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <Icon size={24} className={stat.color} />
                </div>
              </div>
              <p className="text-sm text-text-muted font-medium mb-1">{stat.label}</p>
              <p className="text-2xl font-bold text-text-primary">{stat.value}</p>
            </Card>
          );
        })}
      </div>
      <Card>
        <div className="text-center text-text-muted py-10">Usage analytics charts placeholder. Linked to {company?.name || 'Unknown'}.</div>
      </Card>
    </div>
  );
};

// =====================================================
// MAIN APP COMPONENT
// =====================================================

export default function CompanyManagement() {
  const [activeTab, setActiveTab] = useState('view');
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewDetailCompany, setViewDetailCompany] = useState(null);

  // FETCH DATA & SOCKET
  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const data = await fetchWithAuth("/companies");
        if (Array.isArray(data)) setCompanies(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadCompanies();

    socket.connect();
    const events = ["company_added", "company_updated", "company_deleted"];
    events.forEach(evt => socket.on(evt, loadCompanies));

    return () => {
      events.forEach(evt => socket.off(evt));
      socket.disconnect();
    };
  }, []);

  const handleViewDetails = (company) => {
    setViewDetailCompany(company);
    setActiveTab('details');
  };

  const tabs = [
    { id: 'view', label: 'All Companies', icon: Building2 },
    { id: 'manage', label: 'Add/Remove', icon: Plus },
    { id: 'status', label: 'Status Mgmt', icon: Activity },
    { id: 'details', label: 'Company Details', icon: Eye },
    { id: 'analytics', label: 'Usage Analytics', icon: BarChart3 }
  ];

  const renderPage = () => {
    switch (activeTab) {
      case 'view': return <ViewAllCompanies companies={companies} onViewDetails={handleViewDetails} />;
      case 'manage': return <AddRemoveCompanies companies={companies} />;
      case 'status': return <StatusManagement companies={companies} />;
      case 'details': return <CompanyDetails company={viewDetailCompany || companies[0]} />;
      case 'analytics': return <UsageAnalytics company={viewDetailCompany || companies[0]} />;
      default: return <ViewAllCompanies companies={companies} onViewDetails={handleViewDetails} />;
    }
  };

  return (
    <DashboardLayout title="Company Hub" subtitle="Manage and view all registered companies">
      <div className="space-y-6">
        {/* Horizontal Tabs Navigation */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === tab.id
                  ? 'bg-teal text-white shadow-lg'
                  : 'bg-white/10 text-text-muted hover:text-white hover:bg-white/20'
                  }`}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-[500px]">
          {loading ? <div className="text-white">Loading...</div> : renderPage()}
        </div>
      </div>
    </DashboardLayout>
  );
}