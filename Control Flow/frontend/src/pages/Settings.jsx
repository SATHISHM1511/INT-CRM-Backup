// src/pages/Settings.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import {
  Settings, Zap, Shield, LayoutGrid, Clock, Mail, Users, ClipboardList, TrendingUp,
  Key, Plus, Eye, Pencil, Trash2, Sliders, Calendar, ChevronDown, Check, X, Save
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { fetchWithAuth } from '../utils/api';
import { socket } from '../services/socket';

/* ------------------------------------------------------------
   Reusable UI primitives (Page Specific)
   ------------------------------------------------------------ */

const Input = ({ label, id, value, onChange, placeholder = '', type = 'text', className = '' }) => (
  <div className={`mb-4 ${className}`}>
    {label && <label htmlFor={id} className="block text-sm font-bold text-text-primary mb-1">{label}</label>}
    <input
      id={id}
      type={type}
      value={value || ''}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full p-3 rounded-xl bg-white/10 border border-white/10 text-text-primary focus:ring-2 focus:ring-teal focus:border-transparent outline-none transition duration-150"
    />
  </div>
);

const Select = ({ label, id, value, onChange, options = [], className = '' }) => (
  <div className={`mb-4 ${className}`}>
    {label && <label htmlFor={id} className="block text-sm font-bold text-text-primary mb-1">{label}</label>}
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        className="appearance-none w-full p-3 rounded-xl bg-white/10 border border-white/10 text-text-primary focus:ring-2 focus:ring-teal focus:border-transparent outline-none transition duration-150 pr-10 [&>option]:text-navy"
      >
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
    </div>
  </div>
);

const ToggleSwitch = ({ checked, onChange, label, disabled = false }) => (
  <label className={`flex items-center cursor-pointer ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
    <div className="relative">
      <input
        type="checkbox"
        checked={!!checked}
        onChange={onChange}
        className="sr-only"
        disabled={disabled}
      />
      <div className={`block w-12 h-6 rounded-full transition-colors duration-300 ${checked ? 'bg-teal' : 'bg-white/20'}`}></div>
      <div className={`absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 ${checked ? 'translate-x-6' : 'translate-x-0'}`}></div>
    </div>
    {label && <div className="ml-3 text-sm font-medium text-text-primary">{label}</div>}
  </label>
);

const SectionHeader = ({ title, description, icon: Icon }) => (
  <div className="mb-8 border-b border-white/10 pb-4">
    <h1 className="text-3xl font-extrabold text-text-primary flex items-center mb-1">
      {Icon && <Icon className="w-8 h-8 mr-3 text-gold" />}
      {title}
    </h1>
    <p className="text-text-muted">{description}</p>
  </div>
);

/* ------------------------------------------------------------
   Data Hook
   ------------------------------------------------------------ */

const useSettings = () => {
  const [settingsMap, setSettingsMap] = useState({});
  const [loading, setLoading] = useState(true);

  const loadSettings = async () => {
    try {
      const data = await fetchWithAuth('/settings');
      if (Array.isArray(data)) {
        // Convert array [{setting_key, setting_value}] to object {key: value}
        const map = data.reduce((acc, item) => {
          acc[item.setting_key] = item.setting_value;
          return acc;
        }, {});
        setSettingsMap(map);
      }
    } catch (e) {
      console.error("Failed to fetch settings", e);
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key, newValue) => {
    try {
      await fetchWithAuth(`/settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify({ value: newValue })
      });
      // Optimistic update
      setSettingsMap(prev => ({ ...prev, [key]: newValue }));
    } catch (e) {
      console.error(`Failed to update setting ${key}`, e);
      alert("Failed to save setting.");
    }
  };

  useEffect(() => {
    loadSettings();
    socket.connect();
    socket.on('settings_updated', loadSettings);
    return () => {
      socket.off('settings_updated', loadSettings);
    };
  }, []);

  return { settingsMap, updateSetting, loading };
};

/* ------------------------------------------------------------
   Pages: SystemConfigurationPage, RolePermissionPage, FeatureTogglesPage
   ------------------------------------------------------------ */

/* --------------- System Configuration --------------- */
const SystemConfigurationPage = ({ data, onSave }) => {
  const [localData, setLocalData] = useState(data || {});

  useEffect(() => { setLocalData(data || {}); }, [data]);

  const handleChange = useCallback((e) => {
    const { id, value, type, checked } = e.target;
    setLocalData(prev => ({
      ...prev,
      [id]: type === 'checkbox' ? checked : value
    }));
  }, []);

  const handleSaveClick = () => {
    onSave(localData);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="System Configuration"
        description="Manage core platform settings, security policies, and communication templates."
        icon={Settings}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="General System Settings" icon={LayoutGrid}>
            <div className="p-4">
              <Input label="System Name" id="systemName" value={localData.systemName} onChange={handleChange} placeholder="e.g., Nexus Admin Platform" />
              <Input label="Default Domain" id="defaultDomain" value={localData.defaultDomain} onChange={handleChange} placeholder="e.g., app.mynexus.com" />
              <Input label="Support Contact Email" id="supportEmail" value={localData.supportEmail} onChange={handleChange} placeholder="support@mynexus.com" type="email" />
            </div>
          </Card>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <Card title="Security Policy" icon={Shield}>
            <div className="p-4">
              <Input label="Password Requirements" id="passwordPolicy" value={localData.passwordPolicy} onChange={handleChange} placeholder="Min 8 chars, 1 uppercase, 1 symbol" />
              <Select
                label="Session Timeout (Inactivity)"
                id="sessionTimeout"
                value={localData.sessionTimeout || '60m'}
                onChange={handleChange}
                options={[
                  { value: '30m', label: '30 Minutes' },
                  { value: '60m', label: '1 Hour' },
                  { value: '240m', label: '4 Hours (Standard)' },
                  { value: '0', label: 'Never (Not Recommended)' },
                ]}
              />
              <div className="mt-6 flex justify-between items-center">
                <span className="text-sm font-medium text-text-primary">Enable MFA Enforcement</span>
                <ToggleSwitch
                  checked={localData.mfaEnforcement}
                  onChange={(e) => handleChange({ target: { id: 'mfaEnforcement', type: 'checkbox', checked: e.target.checked } })}
                />
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        <Card title="Default Email Templates" icon={Mail}>
          <div className="flex flex-col space-y-3 p-4">
            <ToggleSwitch label="Welcome Email Template Active" checked={localData.emailWelcome} onChange={() => setLocalData(prev => ({ ...prev, emailWelcome: !prev.emailWelcome }))} />
            <ToggleSwitch label="Password Reset Template Active" checked={localData.emailReset} onChange={() => setLocalData(prev => ({ ...prev, emailReset: !prev.emailReset }))} />
            <ToggleSwitch label="New Device Login Alert" checked={localData.emailNewDevice} onChange={() => setLocalData(prev => ({ ...prev, emailNewDevice: !prev.emailNewDevice }))} />
          </div>
        </Card>

        <Card title="Notification Settings" icon={Clock}>
          <div className="flex flex-col space-y-3 p-4">
            <ToggleSwitch label="In-App Notifications Enabled" checked={localData.notifInApp} onChange={() => setLocalData(prev => ({ ...prev, notifInApp: !prev.notifInApp }))} />
            <ToggleSwitch label="System Health Alerts (Critical)" checked={localData.notifHealth} onChange={() => setLocalData(prev => ({ ...prev, notifHealth: !prev.notifHealth }))} />
            <ToggleSwitch label="Marketing Email Sync Allowed" checked={localData.notifMarketing} onChange={() => setLocalData(prev => ({ ...prev, notifMarketing: !prev.notifMarketing }))} />
          </div>
        </Card>
      </div>

      <div className="mt-8 flex justify-end gap-4">
        <Button variant="secondary" onClick={() => setLocalData(data || {})}>Revert</Button>
        <Button variant="primary" icon={Save} onClick={handleSaveClick}>Save Configuration</Button>
      </div>
    </div>
  );
};

/* --------------- Role & Permission Settings --------------- */

const modules = [
  { name: 'Users Management', key: 'users', icon: Users },
  { name: 'Company Billing', key: 'billing', icon: ClipboardList },
  { name: 'Audit Logs', key: 'logs', icon: Key },
  { name: 'Feature Toggles', key: 'features', icon: Sliders },
  { name: 'Advanced Analytics', key: 'analytics', icon: TrendingUp },
];

const PermissionMatrix = ({ selectedRole }) => {
  const permissions = ['Create', 'Read', 'Update', 'Delete'];
  const mockRolePerms = selectedRole?.permissions || {};

  const hasPerm = (moduleKey, permChar) => mockRolePerms[moduleKey]?.includes(permChar) || false;

  return (
    <div className="mt-6 overflow-x-auto">
      <h3 className="text-lg font-semibold mb-3 text-text-primary">
        Permissions for: <span className="text-gold">{selectedRole ? selectedRole.name : 'View All'}</span>
      </h3>

      <div className="min-w-[600px] border-b border-white/10">
        <div className="grid grid-cols-5 p-3 font-bold text-sm text-text-primary border-b border-white/10 bg-white/5 rounded-t-xl">
          <div className="col-span-1">Module</div>
          {permissions.map(p => <div key={p} className="text-center">{p}</div>)}
        </div>

        {modules.map((mod) => (
          <div key={mod.key} className="grid grid-cols-5 py-3 border-b border-white/5 hover:bg-white/10 transition duration-150">
            <div className="col-span-1 flex items-center text-text-primary font-medium">
              <mod.icon className="w-4 h-4 mr-2 text-teal" />
              {mod.name}
            </div>

            {['C', 'R', 'U', 'D'].map((permChar) => (
              <div key={permChar} className="text-center">
                <span className={`
                  inline-block px-3 py-1 rounded-full text-xs font-semibold 
                  ${hasPerm(mod.key, permChar)
                    ? (mod.key === 'features' || mod.key === 'logs' ? 'bg-gold/20 text-gold border border-gold' : 'bg-teal/20 text-teal border border-teal')
                    : 'bg-white/5 text-text-muted opacity-50'
                  }
                `}>
                  {hasPerm(mod.key, permChar) ? <Check className="w-3 h-3 inline-block" /> : <X className="w-3 h-3 inline-block" />}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

const RoleFormModal = ({ isOpen, onClose, roleData, onSave }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [perms, setPerms] = useState({ users: ['R'], billing: [], logs: [], features: [], analytics: [] });

  useEffect(() => {
    if (isOpen) {
      setName(roleData?.name || '');
      setDescription(roleData?.description || '');
      setPerms(roleData?.permissions ?
        // Expand string "CRUD" to ['C','R','U','D']
        Object.keys(roleData.permissions).reduce((acc, k) => ({ ...acc, [k]: roleData.permissions[k].split('') }), {})
        : { users: ['R'], billing: [], logs: [], features: [], analytics: [] });
    }
  }, [roleData, isOpen]);

  const handlePermToggle = (moduleKey, permChar) => {
    setPerms(prev => {
      const current = prev[moduleKey] || [];
      if (current.includes(permChar)) {
        return { ...prev, [moduleKey]: current.filter(p => p !== permChar) };
      } else {
        return { ...prev, [moduleKey]: [...current, permChar].sort() };
      }
    });
  };

  const handleSubmit = () => {
    const newRole = {
      id: roleData?.id || Date.now(),
      name,
      description,
      permissions: Object.keys(perms).reduce((acc, key) => ({ ...acc, [key]: perms[key].join('') }), {}),
      users: roleData?.users || 0
    };
    onSave(newRole);
    onClose();
  };

  if (!isOpen) return null;

  const permissionChars = ['C', 'R', 'U', 'D'];
  const permissionLabels = ['Create', 'Read', 'Update', 'Delete'];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto transform scale-100 transition-all duration-300">
        <Card>
          <div className="p-6">
            <h2 className="text-xl font-bold mb-6 text-text-primary flex items-center">
              <Plus className="w-5 h-5 mr-2 text-teal" />
              {roleData ? 'Edit Role' : 'Create New Role'}
            </h2>
            <Input label="Role Name" id="roleName" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Finance Specialist" />
            <Input label="Description" id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Briefly describe responsibilities" />

            <h3 className="text-xl font-bold mt-6 mb-4 text-text-primary border-b border-white/10 pb-2">Permissions Matrix</h3>

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm text-text-primary">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5">
                    <th className="p-3 text-left w-1/4">Module</th>
                    {permissionLabels.map(p => <th key={p} className="p-3 text-center">{p}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {modules.map(mod => (
                    <tr key={mod.key} className="border-b border-white/10 hover:bg-white/5">
                      <td className="p-3 font-medium flex items-center">
                        <mod.icon className="w-4 h-4 mr-2 text-teal" />
                        {mod.name}
                      </td>
                      {permissionChars.map((permChar, idx) => {
                        const isChecked = perms[mod.key]?.includes(permChar);
                        return (
                          <td key={permChar} className="p-3 text-center">
                            <ToggleSwitch
                              checked={!!isChecked}
                              onChange={() => handlePermToggle(mod.key, permChar)}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex justify-end gap-4">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button variant="primary" onClick={handleSubmit}>Save Role</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

const RolePermissionPage = ({ data = [], onSave }) => {
  const [roles, setRoles] = useState(data); // Expects array of roles
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [selectedRoleForMatrix, setSelectedRoleForMatrix] = useState(null);

  useEffect(() => {
    if (Array.isArray(data)) {
      setRoles(data);
      if (data.length > 0 && !selectedRoleForMatrix) setSelectedRoleForMatrix(data[0]);
    }
  }, [data]);

  const handleEdit = (role) => { setEditingRole(role); setIsModalOpen(true); };
  const handleCreate = () => { setEditingRole(null); setIsModalOpen(true); };

  const handleSaveRole = (newRole) => {
    let newRoles;
    const exists = roles.find(r => r.id === newRole.id);
    if (exists) newRoles = roles.map(r => r.id === newRole.id ? newRole : r);
    else newRoles = [...roles, newRole];

    setRoles(newRoles);
    onSave(newRoles);
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this role?')) {
      const newRoles = roles.filter(r => r.id !== id);
      setRoles(newRoles);
      if (selectedRoleForMatrix?.id === id) setSelectedRoleForMatrix(newRoles[0] || null);
      onSave(newRoles);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Role & Permission Settings"
        description="Define user roles, manage permissions matrix, and control access levels across the platform."
        icon={Users}
      />

      <div className="grid grid-cols-1 gap-6">
        <Card title="Defined Roles" icon={Key}>
          <div className="p-4">
            <div className="flex justify-end mb-4">
              <Button variant="primary" icon={Plus} onClick={handleCreate}>Create New Role</Button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm text-text-primary rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10 font-bold">
                    <th className="p-4 text-left">Role Name</th>
                    <th className="p-4 text-left hidden md:table-cell">Description</th>
                    <th className="p-4 text-center">Users Assigned</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(roles || []).map(role => (
                    <tr key={role.id}
                      onClick={() => setSelectedRoleForMatrix(role)}
                      className={`border-b border-white/10 transition duration-150 cursor-pointer ${selectedRoleForMatrix?.id === role.id ? 'bg-teal/10 border-teal/20' : 'hover:bg-white/5'}`}>
                      <td className="p-4 font-semibold">{role.name}</td>
                      <td className="p-4 hidden md:table-cell text-text-secondary">{role.description}</td>
                      <td className="p-4 text-center">
                        <span className="bg-teal/10 text-teal px-3 py-1 rounded-full text-xs font-medium">{role.users}</span>
                      </td>
                      <td className="p-4 text-center space-x-2">
                        <button onClick={(e) => { e.stopPropagation(); setSelectedRoleForMatrix(role); }} className="text-teal hover:text-gold p-1 rounded-full"><Eye className="w-4 h-4" /></button>
                        <button onClick={(e) => { e.stopPropagation(); handleEdit(role); }} className="text-teal hover:text-gold p-1 rounded-full"><Pencil className="w-4 h-4" /></button>
                        <button onClick={(e) => { e.stopPropagation(); handleDelete(role.id); }} className="text-red-500 hover:text-red-700 p-1 rounded-full"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                  {(!roles || roles.length === 0) && <tr><td colSpan={4} className="text-center p-4">No roles defined.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </Card>

        {selectedRoleForMatrix && (
          <Card title="Active Permission Matrix" icon={Shield}>
            <div className="p-4">
              <PermissionMatrix selectedRole={selectedRoleForMatrix} />
            </div>
          </Card>
        )}
      </div>

      <RoleFormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} roleData={editingRole} onSave={handleSaveRole} />
    </div>
  );
};

/* --------------- Feature Toggles --------------- */

const FeatureTogglesPage = ({ data = [], onSave }) => {
  const [features, setFeatures] = useState(data);
  const [filterCategory, setFilterCategory] = useState('All');

  useEffect(() => { setFeatures(data || []) }, [data]);

  const categories = useMemo(() => ['All', ...new Set(features.map(f => f.category))], [features]);

  const handleToggle = (id) => {
    const newFeatures = features.map(f => f.id === id ? { ...f, active: !f.active } : f);
    setFeatures(newFeatures);
    onSave(newFeatures);
  };

  const handleScheduleToggle = (id) => {
    const newFeatures = features.map(f => f.id === id ? { ...f, scheduled: !f.scheduled } : f);
    setFeatures(newFeatures);
    onSave(newFeatures);
  };

  const filteredFeatures = useMemo(() => {
    if (filterCategory === 'All') return features;
    return features.filter(f => f.category === filterCategory);
  }, [features, filterCategory]);

  const FeatureRow = ({ feature }) => {
    const isActive = feature.active && !feature.scheduled;
    const isScheduled = feature.scheduled;
    return (
      <div className={`
        flex items-center p-4 rounded-xl mb-4 transition-all duration-300
        ${isActive ? 'bg-teal/5 border border-teal/20 shadow-sm' : 'bg-white/5 border border-white/10'}
        hover:bg-white/10 hover:shadow-md
      `}>
        <div className="flex-grow">
          <div className="flex items-center mb-1">
            <Zap className={`w-5 h-5 mr-3 ${isActive ? 'text-teal' : 'text-text-muted'}`} />
            <h4 className="font-semibold text-lg text-text-primary">{feature.name}</h4>
            <span className={`ml-4 px-3 py-0.5 rounded-full text-xs font-bold ${isActive ? 'bg-teal text-white' : (isScheduled ? 'bg-gold text-navy' : 'bg-white/20 text-text-muted')}`}>
              {isActive ? 'Active' : (isScheduled ? 'Scheduled' : 'Disabled')}
            </span>
            <span className="ml-3 px-3 py-0.5 rounded-full text-xs font-medium bg-teal/10 text-teal border border-teal/20">{feature.category}</span>
          </div>
          <p className="text-sm text-text-secondary ml-8">{feature.description}</p>
          {isScheduled && feature.scheduleDate && (
            <p className="text-xs text-gold ml-8 mt-1 flex items-center"><Calendar className="w-3 h-3 mr-1" />Active on: {feature.scheduleDate}</p>
          )}
        </div>

        <div className="flex flex-col items-end space-y-2 ml-4 min-w-[150px]">
          <ToggleSwitch checked={feature.active} onChange={() => handleToggle(feature.id)} label="Enable/Disable" />
          <ToggleSwitch checked={feature.scheduled} onChange={() => handleScheduleToggle(feature.id)} label="Enable Scheduling" disabled={!feature.active} />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader title="Feature Toggles" description="Control platform feature availability globally using feature flags." icon={Sliders} />
      <Card title="Feature Flag Management" icon={Zap}>
        <div className="p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 border-b border-white/10 pb-4">
            <h3 className="text-lg font-semibold text-text-primary mb-2 md:mb-0">Filter by Category:</h3>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-4 py-1 rounded-lg text-sm font-medium transition-colors ${filterCategory === cat
                    ? 'bg-teal text-white shadow-md'
                    : 'bg-white/10 text-text-primary hover:bg-white/20'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredFeatures.map(feature => <FeatureRow key={feature.id} feature={feature} />)}

          {filteredFeatures.length === 0 && <p className="text-center text-text-muted py-10">No features found.</p>}
        </div>
      </Card>
    </div>
  );
};

/* ------------------------------------------------------------
   Main exported Settings "page" component (mountable)
   ------------------------------------------------------------ */
export default function SettingsPage() {
  const [activePage, setActivePage] = useState('system');
  const { settingsMap, updateSetting, loading } = useSettings();

  const handleSystemSave = (newConfig) => updateSetting('system_config', newConfig);
  const handleRolesSave = (newRoles) => updateSetting('roles_config', newRoles);
  const handleFeaturesSave = (newFeatures) => updateSetting('feature_toggles', newFeatures);

  // Default Fallbacks if DB is empty
  const systemConfig = settingsMap['system_config'] || {};
  const featureToggles = settingsMap['feature_toggles'] || [];
  const rolesConfig = settingsMap['roles_config'] || [
    { id: 1, name: 'Super Admin', description: 'Full access', users: 1, permissions: { users: 'CRUD', logs: 'R', billing: 'CRUD', analytics: 'R' } }
  ];

  if (loading && Object.keys(settingsMap).length === 0) {
    return (
      <DashboardLayout title="Admin Settings">
        <div className="p-8 text-center text-text-muted">Loading settings...</div>
      </DashboardLayout>
    );
  }

  const renderContent = () => {
    switch (activePage) {
      case 'system': return <SystemConfigurationPage data={systemConfig} onSave={handleSystemSave} />;
      case 'roles': return <RolePermissionPage data={rolesConfig} onSave={handleRolesSave} />;
      case 'features': return <FeatureTogglesPage data={featureToggles} onSave={handleFeaturesSave} />;
      default: return null;
    }
  };

  const tabs = [
    { id: 'system', label: 'System Config', icon: Settings },
    { id: 'roles', label: 'Roles & Permissions', icon: Users },
    { id: 'features', label: 'Feature Toggles', icon: Sliders },
  ];

  return (
    <DashboardLayout title="Admin Settings" subtitle="Configure system-wide settings, roles, and features.">
      <div className="space-y-6">
        {/* Horizontal Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActivePage(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activePage === tab.id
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
          {renderContent()}
        </div>
      </div>
    </DashboardLayout>
  );
};
