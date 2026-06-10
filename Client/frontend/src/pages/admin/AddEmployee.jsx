import React, { useState, useEffect } from 'react';
import { useNotification } from '../../context/NotificationContext';
import { addMessage } from '../../utils/messageStore';
import { useSocket } from '../../context/SocketContext';
import { useTrialContext } from '../../context/TrialContext';
import ResetPasswordModal from '../../components/common/ResetPasswordModal';
import EditAdminModal from '../../components/admin/EditAdminModal';
import DeleteConfirmationModal from '../../components/common/DeleteConfirmationModal';
import PlanLimitPopup from '../../components/common/PlanLimitPopup';
import { X, Plus, Eye, EyeOff } from 'lucide-react';
import UserAvatar from '../../components/common/meet/UserAvatar';

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

const FormModal = ({ isOpen, onClose, title, children, headerActions }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all scale-100 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gray-50 p-4 flex justify-between items-center border-b shrink-0">
          <h3 className="text-xl font-semibold text-gray-800">{title}</h3>
          <div className="flex items-center gap-2">
            {headerActions}
            <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 text-gray-500 hover:text-gray-700 transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};

export default function EmployeeManager() {
  const [employees, setEmployees] = useState([]);
  const { showNotification } = useNotification();
  const socket = useSocket();

  // Add Employee form state
  const initialAddForm = {
    employee_id: "",
    name: "",
    role: "",
    status: "Contract",
    company_name: "",
    company_email: "",
    company_email_password: "",
    personal_email: "",
    website_pass: "",
  };

  // Add Admin form state
  const initialAdminForm = {
    name: "",
    email: "",
    password: "",
    company_name: ""
  };

  const [form, setForm] = useState(initialAddForm);
  const [adminForm, setAdminForm] = useState(initialAdminForm);
  const [admins, setAdmins] = useState([]);

  // Plan limit popup state
  const [limitPopup, setLimitPopup] = useState(null); // { type, used, max } | null

  // Trial context – used to disable buttons when expired
  const { isExpired } = useTrialContext();

  // Password Visibility States
  const [showWebsitePass, setShowWebsitePass] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  // Edit states
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState(null);

  // Reset Password Modal State
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Edit Admin State
  const [isAdminEditOpen, setIsAdminEditOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState(null);

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Add New Modal States
  const [isAddEmployeeOpen, setIsAddEmployeeOpen] = useState(false);
  const [isAddAdminOpen, setIsAddAdminOpen] = useState(false);

  useEffect(() => {
    fetchEmployees();
    fetchAdmins();

    if (socket) {
      const handleUpdate = (data) => {
        if (["employee_created", "employee_updated", "employee_deleted"].includes(data.type)) {
          fetchEmployees();
        }
        if (["admin_created", "admin_updated", "admin_deleted"].includes(data.type)) {
          fetchAdmins();
        }
      };
      socket.on("dashboard-update", handleUpdate);
      return () => socket.off("dashboard-update", handleUpdate);
    }
  }, [socket]);

  const fetchEmployees = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/admin/employees", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
      }
    } catch (err) {
      console.error("Failed to fetch employees", err);
    }
  };

  const fetchAdmins = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/admin/admins", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdmins(data);
      }
    } catch (err) {
      console.error("Failed to fetch admins", err);
    }
  };

  // --------------------
  // Add Form Change
  // --------------------
  const handleAddChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAdminChange = (e) => {
    setAdminForm({ ...adminForm, [e.target.name]: e.target.value });
  };

  // --------------------
  // CREATE EMPLOYEE
  // --------------------
  const createEmployee = async () => {
    // UPDATED VALIDATION: Removed company_name and company_email_password checks
    if (!form.employee_id || !form.name || !form.company_email || !form.website_pass || !form.personal_email) {
      try {
        showNotification({
          title: "Validation",
          message: "Please fill all required fields.",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const parsedUser = JSON.parse(storedUser);
      const { token } = parsedUser;

      // AUTO-ASSIGN COMPANY FROM ADMIN CONTEXT
      const adminCompanyName = parsedUser.company_name;

      if (!adminCompanyName) {
        showNotification({
          title: "Error",
          message: "Admin company context missing. Relogin required.",
          type: "error"
        });
        return;
      }

      const response = await fetch("/api/admin/create-employee", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          employee_id: form.employee_id,
          name: form.name,
          personal_email: form.personal_email,
          company_email: form.company_email,
          company_email_password: "managed_by_system", // Placeholder to satisfy backend if needed
          website_pass: form.website_pass,
          role: form.role,
          status: form.status,
          company_name: adminCompanyName // Auto-assigned
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Detect plan limit error
        if (response.status === 403 && data.limit_reached) {
          const match = data.message?.match(/(\d+)/);
          const max = match ? parseInt(match[1]) : 0;
          setLimitPopup({ type: 'employee', used: max, max });
          return;
        }
        throw new Error(data.message || "Failed to create employee");
      }

      fetchEmployees();

      try {
        showNotification({
          title: "Employee Added",
          message: `Employee "${form.name}" added successfully. Welcome email sent!`,
          type: "employee",
          duration: 4000,
          icon: "➕",
        });
        addMessage({
          type: "employee",
          title: "Employee Added",
          description: `Employee ${form.name} was added by admin.`,
          icon: "➕",
        });
      } catch (err) { }

      setForm(initialAddForm);
      setIsAddEmployeeOpen(false); // Close Modal on Success
    } catch (error) {
      console.error("Create employee error:", error);
      try {
        showNotification({
          title: "Failed to Add Employee",
          message: error.message || "Could not create employee",
          type: "error",
          duration: 4000,
          icon: "❌",
        });
      } catch (err) { }
    }
  };

  // --------------------
  // CREATE ADMIN
  // --------------------
  const createAdmin = async () => {
    if (!adminForm.name || !adminForm.email || !adminForm.password || !adminForm.company_name) {
      try {
        showNotification({
          title: "Validation",
          message: "Please fill all required fields for Admin.",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const response = await fetch("/api/admin/create-admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify(adminForm),
      });

      const data = await response.json();

      if (!response.ok) {
        // Detect plan limit error
        if (response.status === 403 && data.limit_reached) {
          const match = data.message?.match(/(\d+)/);
          const max = match ? parseInt(match[1]) : 0;
          setLimitPopup({ type: 'admin', used: max, max });
          return;
        }
        throw new Error(data.message || "Failed to create admin");
      }

      fetchAdmins();

      try {
        showNotification({
          title: "Admin Added",
          message: `Admin "${adminForm.name}" added successfully.`,
          type: "success",
          duration: 4000,
          icon: "🛡️",
        });
      } catch (err) { }

      setAdminForm(initialAdminForm);
      setIsAddAdminOpen(false); // Close Modal on Success
    } catch (error) {
      console.error("Create admin error:", error);
      try {
        showNotification({
          title: "Failed to Add Admin",
          message: error.message || "Could not create admin",
          type: "error",
          duration: 4000,
          icon: "❌",
        });
      } catch (err) { }
    }
  };

  // --------------------
  // DELETE HANDLERS
  // --------------------
  const initiateDeleteAdmin = (admin) => {
    setUserToDelete({ ...admin, type: 'admin' });
    setDeleteModalOpen(true);
  };

  const initiateDeleteEmployee = (emp) => {
    setUserToDelete({ ...emp, type: 'employee' });
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const endpoint = userToDelete.type === 'admin'
        ? `/api/admin/admins/${userToDelete.id}`
        : `/api/admin/employees/${userToDelete.id}`;

      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        if (userToDelete.type === 'admin') fetchAdmins();
        else fetchEmployees();

        try {
          showNotification({
            title: `${userToDelete.type === 'admin' ? 'Admin' : 'Employee'} Deleted`,
            message: `${userToDelete.name} removed successfully`,
            type: "success",
            icon: "🗑️"
          });
        } catch (e) { }
      } else {
        const data = await res.json();
        throw new Error(data.message || "Failed to delete");
      }
    } catch (err) {
      console.error("Delete error", err);
      try {
        showNotification({
          title: "Delete Failed",
          message: err.message,
          type: "error",
          icon: "❌"
        });
      } catch (e) { }
    } finally {
      setIsDeleting(false);
      setDeleteModalOpen(false);
      setUserToDelete(null);
    }
  };

  // --------------------
  // EDIT ADMIN
  // --------------------
  const openEditAdmin = (admin) => {
    setSelectedAdmin(admin);
    setIsAdminEditOpen(true);
  };

  const saveAdminEdit = async (id, updatedData) => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/admin/admins/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(updatedData)
      });

      if (res.ok) {
        fetchAdmins();
        try {
          showNotification({
            title: "Admin Updated",
            message: "Admin details updated",
            type: "success",
            icon: "✅"
          });
        } catch (e) { }
      }
    } catch (err) {
      console.error("Update admin error", err);
    }
  };

  // --------------------
  // EDIT EMPLOYEE
  // --------------------
  const startEdit = (emp) => {
    setEditingId(emp.id);
    setEditData({ ...emp });
  };

  const handleEditChange = (e) => {
    setEditData({ ...editData, [e.target.name]: e.target.value });
  };

  const saveEdit = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/admin/employees/${editingId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(editData)
      });

      if (res.ok) {
        fetchEmployees();
        setEditingId(null);
        setEditData(null);
        try {
          showNotification({
            title: "Employee Updated",
            message: "Employee details updated successfully",
            type: "success",
            duration: 3000,
            icon: "✅"
          });
        } catch (err) { }
      }
    } catch (err) {
      console.error("Update error", err);
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData(null);
  };

  // Status badge colors
  const getStatusBadge = (status) => {
    let base = "px-2 py-1 text-xs font-semibold rounded-full";
    if (status === "Contract") return `${base} bg-blue-100 text-blue-800`;
    if (status === "Permanent") return `${base} bg-green-100 text-green-800`;
    if (status === "Part Time") return `${base} bg-yellow-100 text-yellow-800`;
    return base;
  };

  // --------------------
  // RENDER PAGE
  // --------------------
  return (
    <div className="p-8 bg-gray-100 min-h-screen">
      {/* Plan Limit Popup */}
      {limitPopup && (
        <PlanLimitPopup
          type={limitPopup.type}
          used={limitPopup.used}
          max={limitPopup.max}
          onClose={() => setLimitPopup(null)}
        />
      )}
      {/* PAGE TITLE */}
      <h1 className="text-3xl font-bold text-gray-800 mb-8">
        Employee Management Dashboard
      </h1>
      <div className="space-y-12">

        <ResetPasswordModal isOpen={isResetModalOpen} onClose={() => setIsResetModalOpen(false)} />
        <EditAdminModal
          isOpen={isAdminEditOpen}
          onClose={() => setIsAdminEditOpen(false)}
          admin={selectedAdmin}
          onSave={saveAdminEdit}
        />
        <DeleteConfirmationModal
          isOpen={deleteModalOpen}
          onClose={() => setDeleteModalOpen(false)}
          onConfirm={confirmDelete}
          userName={userToDelete?.name || 'User'}
          isDeleting={isDeleting}
        />

        {/* ========================================= */}
        {/* SECTION 1: EMPLOYEE MANAGEMENT           */}
        {/* ========================================= */}
        <section>
          <h2 className="text-2xl font-bold text-gray-700 mb-6 border-b pb-2">Employee Management</h2>

          {/* EMPLOYEE LIST (FULL WIDTH) */}
          <div className="bg-white p-6 rounded-xl shadow-lg h-full flex flex-col" style={{ maxHeight: '750px' }}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-gray-800">
                Employee List <span className="text-sm font-normal text-gray-500">({employees.length} Total)</span>
              </h3>

              <div className="flex gap-2">
                <button
                  onClick={() => setIsAddEmployeeOpen(true)}
                  disabled={isExpired}
                  title={isExpired ? "Upgrade your plan to add employees" : undefined}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg shadow transition font-semibold text-white ${isExpired
                      ? 'bg-gray-400 cursor-not-allowed opacity-70'
                      : 'bg-green-600 hover:bg-green-700'
                    }`}
                >
                  <Plus className="w-4 h-4" />
                  {isExpired ? 'Upgrade Plan Required' : 'Add New Employee'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar overflow-x-auto">
              <table className="min-w-[800px] w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Company Email</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {employees.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-gray-400 italic">
                        No employees found. Add one.
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-gray-50 transition-colors">
                        {editingId === emp.id ? (
                          <>
                            <td className="px-6 py-4">
                              <input
                                name="name"
                                value={editData.name}
                                onChange={handleEditChange}
                                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-300 outline-none"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <input
                                name="role"
                                value={editData.role}
                                onChange={handleEditChange}
                                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-300 outline-none"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <input
                                name="company_email"
                                value={editData.company_email}
                                onChange={handleEditChange}
                                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-300 outline-none"
                              />
                            </td>
                            <td className="px-6 py-4">
                              <select
                                name="status"
                                value={editData.status}
                                onChange={handleEditChange}
                                className="border p-2 rounded w-full focus:ring-2 focus:ring-blue-300 outline-none"
                              >
                                <option value="Contract">Contract</option>
                                <option value="Permanent">Permanent</option>
                                <option value="Part Time">Part Time</option>
                              </select>
                            </td>
                            <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                              <button onClick={saveEdit} className="text-green-600 font-medium hover:text-green-800">Save</button>
                              <button onClick={cancelEdit} className="text-gray-500 font-medium hover:text-gray-700">Cancel</button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <UserAvatar user={emp} size="sm" />
                                <div className="text-sm font-semibold text-gray-900">{emp.name}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{emp.role}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{emp.company_email}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={getStatusBadge(emp.status)}>
                                {(emp.status || "Permanent").toUpperCase()}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right text-sm font-medium space-x-3 whitespace-nowrap">
                              <button onClick={() => startEdit(emp)} className="text-indigo-600 hover:text-indigo-900 transition">Edit</button>
                              <button onClick={() => initiateDeleteEmployee(emp)} className="text-red-500 hover:text-red-700 transition">Delete</button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ADD EMPLOYEE MODAL */}
          <FormModal
            isOpen={isAddEmployeeOpen}
            onClose={() => setIsAddEmployeeOpen(false)}
            title="Add New Employee"
            headerActions={
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-green-600 transition-colors bg-gray-100 hover:bg-green-50 px-3 py-1.5 rounded-lg border border-gray-200"
              >
                Reset Password
              </button>
            }
          >
            <div className="space-y-4">
              {/* Hidden Dummy Fields to trick browser autofill */}
              <input type="text" style={{ display: 'none' }} />
              <input type="password" style={{ display: 'none' }} />
              <input
                type="text"
                name="fake_email"
                style={{ opacity: 0, position: 'absolute', height: 0, width: 0, zIndex: -1 }}
                autoComplete="off"
              />
              <input
                style={{ opacity: 0, position: 'absolute', height: 0, width: 0, zIndex: -1 }}
                autoComplete="off"
              />

              {/* EMPLOYEE ID (NEW) */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Employee ID *</label>
                <input
                  name="employee_id"
                  value={form.employee_id}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition"
                  placeholder="e.g. EMP-001"
                  autoComplete="off"
                />
              </div>

              {/* Full Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Employee Full Name *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition"
                  placeholder="John Doe"
                  autoComplete="off"
                />
              </div>

              {/* Role */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Designation / Role</label>
                <input
                  name="role"
                  value={form.role}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition"
                  placeholder="Software Engineer"
                  autoComplete="off"
                />
              </div>

              {/* Status */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Contract Status</label>
                <select
                  name="status"
                  value={form.status}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition bg-white"
                >
                  <option value="Contract">Contract</option>
                  <option value="Permanent">Permanent</option>
                  <option value="Part Time">Part Time</option>
                </select>
              </div>

              {/* Company email password removed as per requirement */}
              {/* Company name removed - auto-assigned from Admin context */}

              {/* Company Email */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Company Email *</label>
                <input
                  name="company_email"
                  type="email"
                  value={form.company_email}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition"
                  placeholder="john@acme.com"
                  autoComplete="off"
                  data-lpignore="true"
                />
              </div>

              {/* Personal Email */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Personal Email *</label>
                <input
                  name="personal_email"
                  type="email"
                  value={form.personal_email}
                  onChange={handleAddChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition"
                  placeholder="john.personal@gmail.com"
                  autoComplete="off"
                  data-lpignore="true"
                />
              </div>

              {/* Website Password */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Website Login Password *</label>
                <div className="relative">
                  <input
                    name="website_pass"
                    type={showWebsitePass ? "text" : "password"}
                    value={form.website_pass}
                    onChange={handleAddChange}
                    className="w-full p-3 border rounded focus:ring-2 focus:ring-green-400 outline-none transition pr-10"
                    placeholder="Set Login Password"
                    autoComplete="new-password"
                    data-lpignore="true"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWebsitePass(!showWebsitePass)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    {showWebsitePass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  onClick={() => setIsAddEmployeeOpen(false)}
                  className="px-4 py-2 border rounded-lg text-gray-600 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={createEmployee}
                  className="flex-1 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition shadow hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  Create Employee
                </button>
              </div>
            </div>
          </FormModal>

        </section>

        {/* ========================================= */}
        {/* SECTION 2: ADMIN MANAGEMENT              */}
        {/* ========================================= */}
        <section>
          <h2 className="text-2xl font-bold text-gray-700 mb-6 border-b pb-2">Admin Management</h2>

          {/* ADMIN LIST (FULL WIDTH) */}
          <div className="bg-white p-6 rounded-xl shadow-lg h-full flex flex-col" style={{ maxHeight: '500px' }}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-gray-800">
                Admin List <span className="text-sm font-normal text-gray-500">({admins.length} Total)</span>
              </h3>

              <button
                onClick={() => {
                  setAdminForm(initialAdminForm);
                  setIsAddAdminOpen(true);
                }}
                disabled={isExpired}
                title={isExpired ? "Upgrade your plan to add admins" : undefined}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg shadow transition font-semibold text-white ${isExpired
                    ? 'bg-gray-400 cursor-not-allowed opacity-70'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
              >
                <Plus className="w-4 h-4" />
                {isExpired ? 'Upgrade Plan Required' : 'Add New Admin'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar overflow-x-auto">
              <table className="min-w-[700px] w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Created At</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {admins.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-gray-400 italic">
                        No admins found. Add one.
                      </td>
                    </tr>
                  ) : (
                    admins.map((admin) => (
                      <tr key={admin.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <UserAvatar user={admin} size="sm" />
                            <div className="text-sm font-medium text-gray-900">{admin.name}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{admin.email}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                          {formatDateOnly(admin.created_at)}
                        </td>
                        <td className="px-6 py-4 text-right text-sm font-medium space-x-3 whitespace-nowrap">
                          <button onClick={() => openEditAdmin(admin)} className="text-indigo-600 hover:text-indigo-900 transition">Edit</button>
                          <button onClick={() => initiateDeleteAdmin(admin)} className="text-red-500 hover:text-red-700 transition">Delete</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ADD ADMIN MODAL */}
          <FormModal
            isOpen={isAddAdminOpen}
            onClose={() => setIsAddAdminOpen(false)}
            title="Add New Admin"
            headerActions={
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-indigo-600 transition-colors bg-gray-100 hover:bg-indigo-50 px-3 py-1.5 rounded-lg border border-gray-200"
              >
                Reset Password
              </button>
            }
          >
            <div className="space-y-4">
              {/* Hidden Dummy Fields to trick browser autofill */}
              <input type="text" style={{ display: 'none' }} />
              <input type="password" style={{ display: 'none' }} />
              <input
                type="text"
                name="fake_email_admin"
                style={{ opacity: 0, position: 'absolute', height: 0, width: 0, zIndex: -1 }}
                autoComplete="off"
              />
              <input
                type="password"
                name="fake_password_admin"
                style={{ opacity: 0, position: 'absolute', height: 0, width: 0, zIndex: -1 }}
                autoComplete="off"
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Admin Name *</label>
                <input
                  name="name"
                  value={adminForm.name}
                  onChange={handleAdminChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-indigo-400 outline-none transition"
                  placeholder="Admin Full Name"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Admin Email *</label>
                <input
                  name="email"
                  type="email"
                  value={adminForm.email}
                  onChange={handleAdminChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-indigo-400 outline-none transition"
                  placeholder="admin@company.com"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Company Name *</label>
                <input
                  name="company_name"
                  value={adminForm.company_name}
                  onChange={handleAdminChange}
                  className="w-full p-3 border rounded focus:ring-2 focus:ring-indigo-400 outline-none transition"
                  placeholder="Company Name"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">Admin Password *</label>
                <div className="relative">
                  <input
                    name="password"
                    type={showAdminPass ? "text" : "password"}
                    value={adminForm.password}
                    onChange={handleAdminChange}
                    className="w-full p-3 border rounded focus:ring-2 focus:ring-indigo-400 outline-none transition pr-10"
                    placeholder="Secure Password"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass(!showAdminPass)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    {showAdminPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  onClick={() => setIsAddAdminOpen(false)}
                  className="px-4 py-2 border rounded-lg text-gray-600 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={createAdmin}
                  className="flex-1 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition shadow hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  Create Admin
                </button>
              </div>
            </div>
          </FormModal>

        </section>
      </div>
    </div>
  );
}
