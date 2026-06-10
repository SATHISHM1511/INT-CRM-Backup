// src/components/common/meet/MeetingForm.jsx
import React, { useState, useEffect } from "react";
import { useNotification } from "../../../context/NotificationContext";
import { addMessage } from "../../../utils/messageStore";
import UserAvatar from "./UserAvatar"; // GLOBAL AVATAR FIX

/* ================================================
   📌 1. SCHEDULE MEETING FORM (UPDATED)
   ================================================ */
export function MeetingForm({ admins, employees, onCreate, onClose }) {
  const now = new Date();
  const formatDateTime = (date) => date.toISOString().substring(0, 16);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [time, setTime] = useState(formatDateTime(now));
  const [showOk, setShowOk] = useState(false);

  const [selectedMembers, setSelectedMembers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAdmins = admins.filter(user => {
    const name = user.employee_name || user.admin_name || user.name || user.email || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const filteredEmployees = employees.filter(user => {
    const name = user.employee_name || user.admin_name || user.name || user.email || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const { showNotification } = useNotification();
  const minDateTime = formatDateTime(now);

  // Get current user from localStorage
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user") || "{}");
    setCurrentUser(user);
    // Auto-select current user
    if (user.email) {
      setSelectedMembers([user.email]);
    }
  }, []);

  const toggleMember = (email) => {
    setSelectedMembers((prev) =>
      prev.includes(email) ? prev.filter((x) => x !== email) : [...prev, email]
    );
  };

  const handleSelectAll = () => {
    const allEmails = [
      ...admins.map(a => a.email),
      ...employees.map(e => e.email)
    ];

    if (selectedMembers.length === allEmails.length) {
      setSelectedMembers([]);
    } else {
      setSelectedMembers(allEmails);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const selectedDate = new Date(time);
    const systemNow = new Date();

    if (systemNow.toDateString() !== now.toDateString()) {
      try {
        showNotification({
          title: "System Time",
          message: "Your system date/time may be incorrect.",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    if (selectedDate < now) {
      try {
        showNotification({
          title: "Invalid Date",
          message: "Past date selected.",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    if (selectedMembers.length === 0) {
      try {
        showNotification({
          title: "Validation",
          message: "Please select at least one participant.",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    // Format meeting_time for backend: "2025-02-20 02:30 PM" (YYYY-MM-DD is safer)
    const meetingDate = new Date(time);
    const yyyy = meetingDate.getFullYear();
    const mm = String(meetingDate.getMonth() + 1).padStart(2, '0');
    const dd = String(meetingDate.getDate()).padStart(2, '0');

    const timeStr = meetingDate.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const formattedTime = `${yyyy}-${mm}-${dd} ${timeStr}`;

    const meetingData = {
      title,
      description,
      meeting_time: formattedTime,
      participants: selectedMembers
    };

    try {
      await onCreate(meetingData);

      showNotification({
        title: "Meeting Scheduled",
        message: `${title || "(No title)"} scheduled on ${meetingDate.toLocaleString()}`,
        type: "meeting",
        duration: 5000,
        icon: "📅",
      });

      addMessage({
        type: "meeting",
        title: "Meeting Scheduled",
        description: `${title || "Untitled meeting"} — ${meetingDate.toLocaleString()}`,
        icon: "📅",
      });
    } catch (err) {
      console.error("Error creating meeting:", err);
    }
  };

  const renderUserCard = (user, isAdmin = false) => {
    const email = user.email;
    const name = user.employee_name || user.admin_name || user.name || email;
    const selected = selectedMembers.includes(email);
    const isCurrentUser = currentUser && currentUser.email === email;

    return (
      <div
        key={email}
        onClick={() => toggleMember(email)}
        className={`border rounded-xl p-3 flex items-center gap-3 cursor-pointer transition 
          ${selected ? "border-sky-500 bg-sky-50" : "border-gray-300 hover:bg-gray-100"}`}
      >
        <UserAvatar
          user={{
            name,
            photo: user.photo,
            avatarColor: isAdmin ? "bg-purple-500" : "bg-indigo-500"
          }}
          small
        />

        <div className="flex-1">
          <p className="font-semibold text-gray-800">
            {isCurrentUser ? `You (${name})` : name}
          </p>
          <p className="text-sm text-gray-500">{user.role || (isAdmin ? "Admin" : "Employee")}</p>
        </div>

        <input
          type="checkbox"
          readOnly
          checked={selected}
          className="w-5 h-5 accent-sky-600"
        />
      </div>
    );
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-4 border-b pb-3 sticky top-0 bg-white z-10">
        <h3 className="text-2xl font-bold text-sky-700">Schedule New Meeting</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✖</button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Meeting Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 block w-full border rounded-md p-2"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full border rounded-md p-2"
            placeholder="Enter meeting description..."
          ></textarea>
        </div>

        {/* Date & Time */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Date and Time</label>

          <div className="relative">
            <input
              type="datetime-local"
              value={time}
              min={minDateTime}
              onChange={(e) => {
                setTime(e.target.value);
                setShowOk(true);
              }}
              className="mt-1 block w-full border rounded-md p-2"
              required
            />

            {showOk && (
              <button
                type="button"
                onClick={() => setShowOk(false)}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-sky-600 text-white px-3 py-1 rounded-md text-sm shadow"
              >
                OK
              </button>
            )}
          </div>
        </div>

        {/* PARTICIPANTS SELECT */}
        <div className="mb-2">
          <input
            type="text"
            placeholder="Search participants..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border rounded-md p-2 text-sm"
          />
        </div>
        <div className="flex justify-between items-center">
          <label className="text-sm font-medium text-gray-700">Participants</label>
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-sky-600 font-medium hover:underline text-sm"
          >
            {selectedMembers.length === (admins.length + employees.length) ? "Clear All" : "Select All"}
          </button>
        </div>

        <div className="space-y-4 max-h-96 overflow-y-auto border rounded-lg p-3 bg-gray-50">
          {/* Admin Section */}
          {filteredAdmins.length > 0 && (
            <div>
              <h4 className="font-semibold text-purple-700 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                Admin ({filteredAdmins.length})
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {filteredAdmins.map((admin) => renderUserCard(admin, true))}
              </div>
            </div>
          )}

          {/* Employee Section */}
          {filteredEmployees.length > 0 && (
            <div>
              <h4 className="font-semibold text-indigo-700 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
                Employees ({filteredEmployees.length})
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {filteredEmployees.map((employee) => renderUserCard(employee, false))}
              </div>
            </div>
          )}

          {admins.length === 0 && employees.length === 0 && (
            <p className="text-gray-500 text-center py-4">No users available</p>
          )}
        </div>

        <div className="flex justify-end pt-4 sticky bottom-0 bg-white">
          <button
            type="submit"
            className="bg-sky-600 text-white px-6 py-2 rounded-lg shadow hover:bg-sky-700"
          >
            Schedule
          </button>
        </div>
      </form>
    </div>
  );
}

/* ================================================
   📌 2. INSTANT MEETING FORM (UPDATED)
   ================================================ */
export function InstantMeetForm({ admins, employees, onCreateInstant, onClose }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Get current user from localStorage
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user") || "{}");
    setCurrentUser(user);
    // Auto-select current user
    if (user.email) {
      setSelectedParticipants([user.email]);
    }
  }, []);

  const filteredAdmins = admins.filter(user => {
    const name = user.employee_name || user.admin_name || user.name || user.email || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const filteredEmployees = employees.filter(user => {
    const name = user.employee_name || user.admin_name || user.name || user.email || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const toggleUser = (email) =>
    setSelectedParticipants((prev) =>
      prev.includes(email) ? prev.filter((x) => x !== email) : [...prev, email]
    );

  const handleSelectAll = () => {
    const allEmails = [
      ...admins.map(a => a.email),
      ...employees.map(e => e.email)
    ];

    if (selectedParticipants.length === allEmails.length) {
      setSelectedParticipants([]);
    } else {
      setSelectedParticipants(allEmails);
    }
  };

  const handleStart = async (e) => {
    e.preventDefault();

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');

    const timeStr = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const formattedTime = `${yyyy}-${mm}-${dd} ${timeStr}`;

    const meetingData = {
      title: title || `Instant Meeting (${selectedParticipants.length} people)`,
      description,
      meeting_time: formattedTime,
      participants: selectedParticipants
    };

    try {
      await onCreateInstant(meetingData);
    } catch (err) {
      console.error("Error creating instant meeting:", err);
    }
  };

  const renderUserCheckbox = (user, isAdmin = false) => {
    const email = user.email;
    const name = user.employee_name || user.admin_name || user.name || email;
    const isCurrentUser = currentUser && currentUser.email === email;

    return (
      <label key={email} className="flex items-center space-x-2 text-sm p-2 hover:bg-gray-100 rounded cursor-pointer">
        <input
          type="checkbox"
          checked={selectedParticipants.includes(email)}
          onChange={() => toggleUser(email)}
          className="rounded text-red-600"
        />
        <div className="flex items-center gap-2">
          <UserAvatar
            user={{
              name,
              photo: user.photo,
              avatarColor: isAdmin ? "bg-purple-500" : "bg-indigo-500"
            }}
            small
          />
          <span className={isAdmin ? "font-semibold text-purple-700" : ""}>
            {isCurrentUser ? `You (${name})` : name}
          </span>
        </div>
      </label>
    );
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-4 border-b pb-3 sticky top-0 bg-white z-10">
        <h3 className="text-2xl font-bold text-red-700">Start Instant Meet</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✖</button>
      </div>

      <form onSubmit={handleStart} className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Meeting Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 block w-full border rounded-md p-2"
            placeholder="Instant Meeting"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full border rounded-md p-2"
            placeholder="Enter meeting description..."
          ></textarea>
        </div>

        {/* Participants */}
        <div className="mb-2">
          <input
            type="text"
            placeholder="Search participants..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border rounded-md p-2 text-sm"
          />
        </div>
        <div className="flex justify-between items-center">
          <p className="text-gray-700 font-medium">Select participants:</p>
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-red-600 font-medium hover:underline text-sm"
          >
            {selectedParticipants.length === (admins.length + employees.length) ? "Clear All" : "Select All"}
          </button>
        </div>

        <div className="space-y-3 max-h-64 overflow-y-auto border rounded-md p-3 bg-gray-50">
          {/* Admin Section */}
          {filteredAdmins.length > 0 && (
            <div>
              <h4 className="font-semibold text-purple-700 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                Admin
              </h4>
              <div className="space-y-1">
                {filteredAdmins.map((admin) => renderUserCheckbox(admin, true))}
              </div>
            </div>
          )}

          {/* Employee Section */}
          {filteredEmployees.length > 0 && (
            <div>
              <h4 className="font-semibold text-indigo-700 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
                Employees
              </h4>
              <div className="space-y-1">
                {filteredEmployees.map((employee) => renderUserCheckbox(employee, false))}
              </div>
            </div>
          )}

          {admins.length === 0 && employees.length === 0 && (
            <p className="text-gray-500 text-center py-4">No users available</p>
          )}
        </div>

        <div className="flex justify-end pt-4 sticky bottom-0 bg-white">
          <button
            type="submit"
            disabled={selectedParticipants.length === 0}
            className="bg-red-600 text-white px-6 py-2 rounded-lg shadow hover:bg-red-700 disabled:opacity-50"
          >
            Start Meeting
          </button>
        </div>
      </form>
    </div>
  );
}
