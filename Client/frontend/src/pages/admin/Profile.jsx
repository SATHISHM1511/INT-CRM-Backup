import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

// --- 4. Input or Text Renderer (Moved outside the component for stability) ---
const DetailRow = ({ label, name, value, type = "text", Icon, flexClass = "md:col-span-1", isEditing, handleInputChange, detailLabelClass, detailValueClass, inputClass }) => (
    <div className={`flex flex-col sm:flex-row sm:items-center ${flexClass}`}>
        <p className={detailLabelClass}>{label}:</p>
        {isEditing ? (
            <input
                type={type}
                name={name}
                value={value || ""}
                onChange={handleInputChange}
                className={inputClass}
            />
        ) : (
            <p className={detailValueClass}>
                {Icon && <i data-lucide={Icon} className="inline-block w-4 h-4 mr-1 text-current"></i>}
                {type === 'date' ? (value ? formatDateOnly(value) : "N/A") : (value || "N/A")}
            </p>
        )}
    </div>
);
// --------------------------------------------------------------------------

export default function AdminProfile() {
    const { user, updateUserPhoto } = useAuth();
    const { showNotification } = useNotification();

    // 1. State for Data and Edit Mode
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        role: "Admin",
        email: "",
        phone: "",
        location: "",
        dateOfBirth: "",
        skills: [], // Kept for frontend state, though DB might not persist it yet unless column added
        profileImage: null,
    });
    const [showPhotoMenu, setShowPhotoMenu] = useState(false); // New State for Menu
    const [newSkill, setNewSkill] = useState("");
    const fileInputRef = useRef(null);
    const menuRef = useRef(null);

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowPhotoMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (window.lucide) window.lucide.createIcons();
    }, [isEditing, formData]);

    // Fetch Profile Data
    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
            if (!storedUser) return;
            const { token } = JSON.parse(storedUser);

            const res = await fetch("/api/admin/profile/me", {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setFormData({
                    name: data?.name || "",
                    role: "Admin", // Fixed role for admin
                    email: data?.email || "",
                    phone: data?.phone || "",
                    location: data?.location || "",
                    dateOfBirth: data?.dob || "",
                    skills: Array.isArray(data?.skills) ? data.skills : [], // DB now returns skills
                    profileImage: data?.photo || null
                });
            }
        } catch (err) {
            console.error("Failed to fetch admin profile", err);
        }
    };

    // 2. Class Definitions
    const cardClass = "bg-white border border-gray-100 shadow-lg rounded-xl p-6 transition-all duration-300";
    const iconClass = "w-5 h-5 mr-3 flex-shrink-0 text-indigo-500";
    const skillTagClass = "bg-indigo-100 text-indigo-700 px-3 py-1 text-sm font-medium rounded-full border border-indigo-300 shadow-sm transition-colors flex items-center";
    const detailLabelClass = "font-medium text-gray-500 w-32 min-w-[128px]";
    const detailValueClass = "text-gray-800 font-semibold";
    const inputClass = "w-full p-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition-colors bg-gray-50 text-gray-800";
    const disabledInputClass = "bg-gray-100 cursor-not-allowed";

    // 3. Handlers (Wrapped in useCallback for stability)
    const handleInputChange = useCallback((e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    }, []);

    const handlePhotoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 1. Upload File
        const uploadData = new FormData();
        uploadData.append("file", file);

        try {
            const uploadRes = await fetch("/api/upload", {
                method: "POST",
                body: uploadData
            });

            if (!uploadRes.ok) throw new Error("Upload failed");

            const { url } = await uploadRes.json();

            // 2. Update Profile with New Photo URL (Instant Save)
            await updateProfilePhotoInDB(url);

            // 3. GLOBAL SYNC: Update AuthContext to reflect change in Header immediately
            updateUserPhoto(url);

            setFormData(prev => ({ ...prev, profileImage: url }));
            setShowPhotoMenu(false);
            e.target.value = null; // Reset input

            showNotification?.({ title: "Success", message: "Photo updated", type: "success" });

        } catch (error) {
            console.error(error);
            showNotification({ title: "Error", message: "Failed to upload photo", type: "error" });
        }
    };

    const handleRemovePhoto = async () => {
        try {
            await updateProfilePhotoInDB(null);

            // GLOBAL SYNC: Remove from Header immediately
            updateUserPhoto(null);

            setFormData(prev => ({ ...prev, profileImage: null }));
            setShowPhotoMenu(false);
            showNotification?.({ title: "Success", message: "Photo removed", type: "success" });
        } catch (error) {
            console.error(error);
            showNotification({ title: "Error", message: "Failed to remove photo", type: "error" });
        }
    };

    const updateProfilePhotoInDB = async (photoUrl) => {
        const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
        if (!storedUser) return;
        const { token } = JSON.parse(storedUser);

        // We must send name/email as they are required by the backend validation
        const payload = {
            name: formData.name,
            email: formData.email,
            dob: formData.dateOfBirth,
            location: formData.location,
            phone: formData.phone,
            skills: formData.skills, // Include skills to prevent overwriting with clear
            photo: photoUrl // Pass new photo URL (or null)
        };

        const res = await fetch("/api/admin/profile/update", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || "Update failed");
        }
    };

    const handleEditSaveToggle = async () => {
        if (isEditing) {
            // Save changes
            try {
                const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
                if (!storedUser) return;
                const { token } = JSON.parse(storedUser);

                const payload = {
                    name: formData.name,
                    email: formData.email,
                    dob: formData.dateOfBirth,
                    location: formData.location,
                    phone: formData.phone,
                    skills: formData.skills // Skills now persisted to DB
                };

                const res = await fetch("/api/admin/profile/update", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    showNotification?.({
                        title: "Success",
                        message: "Profile updated successfully",
                        type: "success"
                    });
                    setIsEditing(false);
                } else {
                    const err = await res.json();
                    showNotification?.({
                        title: "Error",
                        message: err.error || "Failed to update profile",
                        type: "error"
                    });
                }
            } catch (error) {
                console.error("Update error:", error);
                showNotification?.({ title: "Error", message: "Server error", type: "error" });
            }
        } else {
            setIsEditing(true);
        }
    };

    const triggerFileInput = () => {
        if (isEditing && fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const handleAddSkill = useCallback(() => {
        const skill = newSkill.trim();
        const currentSkills = Array.isArray(formData?.skills) ? formData.skills : [];
        if (skill && !currentSkills.some(s => s.toLowerCase() === skill.toLowerCase())) {
            setFormData(prev => ({ ...prev, skills: [...currentSkills, skill] }));
            setNewSkill("");
        }
    }, [newSkill, formData.skills]);

    const handleRemoveSkill = useCallback((skillToRemove) => {
        if (!isEditing) return;
        setFormData(prev => ({
            ...prev,
            skills: (Array.isArray(prev?.skills) ? prev.skills : []).filter(skill => skill !== skillToRemove)
        }));
    }, [isEditing]);



    return (
        <div className="min-h-screen bg-gray-50 p-4">
            <div className="space-y-4 max-w-6xl mx-auto">
                {/* Header and Toggle Button */}
                <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center">
                        <i data-lucide="shield-check" className="w-8 h-8 mr-3 text-red-700"></i> {/* Changed icon/color for Admin */}
                        👤 Admin Profile
                    </h1>
                    <button
                        onClick={handleEditSaveToggle}
                        className={`px-6 py-2 rounded-full text-white font-semibold transition-all duration-200 shadow-md flex items-center ${isEditing
                            ? 'bg-green-600 hover:bg-green-700 ring-green-300'
                            : 'bg-indigo-600 hover:bg-indigo-700 ring-indigo-300'
                            } ring-4 ring-opacity-50`}
                    >
                        <i data-lucide={isEditing ? "save" : "pencil"} className="w-5 h-5 mr-2"></i>
                        {isEditing ? "Save Changes" : "Edit Profile"}
                    </button>
                </div>

                {/* 1. Profile Header Section (Main Card) */}
                <div className={`${cardClass} flex flex-col md:flex-row md:items-center justify-between p-8 bg-gradient-to-r from-red-50 to-orange-50 border-orange-200`}> {/* Changed colors to signal admin role */}

                    {/* Profile Avatar and Name */}
                    <div className="flex items-center mb-6 md:mb-0">
                        {/* Avatar and Image Upload Logic (Unchanged) */}
                        <div className="relative mr-6">
                            {/* Avatar Container */}
                            <div
                                className="relative w-24 h-24 flex-shrink-0 group cursor-pointer"
                                onClick={() => setShowPhotoMenu(!showPhotoMenu)}
                            >
                                {formData.profileImage ? (
                                    <img
                                        src={formData.profileImage}
                                        alt="Profile"
                                        className="w-full h-full object-cover rounded-full border-4 border-white shadow-lg"
                                        onError={() => setFormData(prev => ({ ...prev, profileImage: null }))}
                                    />
                                ) : (
                                    <div className="w-full h-full bg-red-600 text-white rounded-full flex items-center justify-center text-3xl font-bold border-4 border-white shadow-lg">
                                        {formData.name ? formData.name.substring(0, 2).toUpperCase() : "AD"}
                                    </div>
                                )}

                                {/* Overlay Icon */}
                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 rounded-full flex items-center justify-center transition-all duration-300">
                                    <i data-lucide="camera" className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 drop-shadow-md"></i>
                                </div>
                            </div>

                            {/* Photo Menu */}
                            {showPhotoMenu && (
                                <div ref={menuRef} className="absolute top-full left-0 mt-2 w-40 bg-white rounded-lg shadow-xl border border-gray-100 z-50 overflow-hidden transform origin-top-left transition-all">
                                    <button
                                        onClick={() => fileInputRef.current.click()}
                                        className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 flex items-center transition-colors"
                                    >
                                        <i data-lucide="upload" className="w-4 h-4 mr-2 text-indigo-500"></i>
                                        Add Photo
                                    </button>
                                    <button
                                        onClick={handleRemovePhoto}
                                        className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 flex items-center transition-colors border-t border-gray-100"
                                    >
                                        <i data-lucide="trash-2" className="w-4 h-4 mr-2"></i>
                                        Remove
                                    </button>
                                </div>
                            )}

                            {/* Hidden Input */}
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                onChange={handlePhotoUpload}
                                accept="image/*"
                            />
                        </div>

                        <div>
                            {isEditing ? (
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="text-3xl font-bold text-gray-900 tracking-tight bg-gray-50 border border-gray-300 rounded-lg p-1.5 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            ) : (
                                <h2 className="text-3xl font-bold text-gray-900 tracking-tight">{formData.name || "Admin Name"}</h2>
                            )}

                            <p className="text-red-600 text-lg mt-1 flex items-center font-medium">
                                <i data-lucide="briefcase" className="w-5 h-5 mr-2 text-red-500"></i>
                                {formData.role}
                            </p>
                        </div>
                    </div>


                </div>

                {/* 2. Main Content Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                    {/* Personal Details Card */}
                    <div className={`${cardClass} lg:col-span-2`}>
                        <h3 className="text-xl font-bold text-gray-800 border-b pb-4 mb-5 flex items-center">
                            <i data-lucide="user-check" className={iconClass}></i>
                            Personal Information
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-sm">

                            {/* Detail Row: Role (TEXT INPUT - as requested for employee side, repeated here) */}
                            <div className="flex flex-col sm:flex-row sm:items-center">
                                <p className={detailLabelClass}>Role:</p>
                                {isEditing ? (
                                    <input
                                        type="text"
                                        name="role"
                                        value={formData.role}
                                        onChange={handleInputChange}
                                        className={inputClass}
                                        disabled
                                    />
                                ) : (
                                    <p className={`${detailValueClass} ${disabledInputClass} px-2 py-1 rounded-lg`}>
                                        {formData.role}
                                    </p>
                                )}
                            </div>

                            {/* Detail Row: Birthday (Uses DetailRow) */}
                            <DetailRow
                                label="Birthday"
                                name="dateOfBirth"
                                value={formData.dateOfBirth}
                                type="date"
                                Icon="calendar"
                                isEditing={isEditing}
                                handleInputChange={handleInputChange}
                                detailLabelClass={detailLabelClass}
                                detailValueClass={detailValueClass}
                                inputClass={inputClass}
                            />

                            {/* Detail Row: Email */}
                            <DetailRow
                                label="Email"
                                name="email"
                                value={formData.email}
                                type="email"
                                isEditing={isEditing}
                                handleInputChange={handleInputChange}
                                detailLabelClass={detailLabelClass}
                                detailValueClass={detailValueClass}
                                inputClass={inputClass}
                            />

                            {/* Detail Row: Location */}
                            <DetailRow
                                label="Location"
                                name="location"
                                value={formData.location}
                                isEditing={isEditing}
                                handleInputChange={handleInputChange}
                                detailLabelClass={detailLabelClass}
                                detailValueClass={detailValueClass}
                                inputClass={inputClass}
                            />

                            {/* Detail Row: Phone */}
                            <DetailRow
                                label="Phone"
                                name="phone"
                                value={formData.phone}
                                type="tel"
                                isEditing={isEditing}
                                handleInputChange={handleInputChange}
                                detailLabelClass={detailLabelClass}
                                detailValueClass={detailValueClass}
                                inputClass={inputClass}
                            />
                        </div>
                    </div>

                    {/* Right Column: Skills */}
                    <div className="space-y-8">
                        {/* Core Skills Card */}
                        <div className={cardClass}>
                            <h3 className="text-xl font-bold text-gray-800 border-b pb-4 mb-5 flex items-center">
                                <i data-lucide="star" className={iconClass}></i>
                                Core Skills
                            </h3>

                            {isEditing && (
                                <div className="flex mb-4 space-x-2">
                                    <input
                                        type="text"
                                        placeholder="Add new skill..."
                                        value={newSkill}
                                        onChange={(e) => setNewSkill(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddSkill();
                                            }
                                        }}
                                        className={`${inputClass} flex-grow`}
                                    />
                                    <button
                                        onClick={handleAddSkill}
                                        className="p-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors flex-shrink-0"
                                    >
                                        <i data-lucide="plus" className="w-5 h-5"></i>
                                    </button>
                                </div>
                            )}

                            {/* Skill Tags Display */}
                            <div className="flex flex-wrap gap-2">
                                {(Array.isArray(formData?.skills) ? formData.skills : []).map(skill => (
                                    <span key={skill} className={skillTagClass}>
                                        {skill}
                                        {isEditing && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSkill(skill)}
                                                className="ml-2 bg-transparent hover:bg-red-50 p-0.5 rounded-full transition-colors flex items-center justify-center group"
                                                title={`Remove ${skill}`}
                                            >
                                                <i data-lucide="x" className="w-3 h-3 text-red-600 group-hover:text-red-800" style={{ color: 'red' }}></i>
                                            </button>
                                        )}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
