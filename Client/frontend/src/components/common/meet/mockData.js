// src/components/common/meet/mockData.js

// Helper – create dates for mock meetings
const createMockDate = (offsetHours) => {
  const now = new Date();
  now.setHours(now.getHours() + offsetHours);
  return now.toISOString();
};

const createOneWeekLaterDate = () => {
  const now = new Date();
  now.setDate(now.getDate() + 7);
  now.setHours(10, 0, 0, 0);
  return now.toISOString();
};

export const ACTIVE_USER_ID = "JD";

export const MOCK_USERS = [
  { id: "JD", name: "You (John Doe)", role: "Employee", status: "Available", avatarColor: "bg-indigo-500", initials: "JD" },
  { id: "SK", name: "Sarah Kumar", role: "Team Lead", status: "Away", avatarColor: "bg-pink-500", initials: "SK" },
  { id: "DL", name: "David Lee", role: "Developer", status: "Available", avatarColor: "bg-green-500", initials: "DL" },
  { id: "EC", name: "Emily Chen", role: "QA", status: "Available", avatarColor: "bg-yellow-500", initials: "EC" },
  { id: "MS", name: "Maya Singh", role: "Designer", status: "Busy", avatarColor: "bg-red-500", initials: "MS" },
];

export const INITIAL_MEETINGS = [
  {
    id: 1,
    title: "Project Alpha Sync",
    time: createMockDate(0.5),
    participants: ["JD", "SK", "DL", "EC"],
    adminId: "SK",
    live: true,
    chat: [
      { senderId: "SK", time: "09:00 AM", text: "Welcome to the standup, team." },
      { senderId: "JD", time: "09:02 AM", text: "I'm sharing my screen now." },
    ],
    status: "LIVE",
    theme: "bg-green-100 border-green-300",
    joinText: "Join",
  },
  {
    id: 2,
    title: "1:1 with Jane Doe",
    time: createMockDate(1.5),
    participants: ["JD", "EC"],
    adminId: "EC",
    live: false,
    chat: [],
    status: "SCHEDULED",
    theme: "bg-white border-gray-200",
    joinText: "Join",
  },
  {
    id: 3,
    title: "Q3 Review Prep (LIVE)",
    time: createMockDate(0.1),
    participants: ["JD", "MS", "SK"],
    adminId: "JD",
    live: true,
    chat: [],
    status: "LIVE",
    theme: "bg-red-100 border-red-300",
    joinText: "Join Now",
  },
  {
    id: 4,
    title: "Finished Retrospective",
    time: createMockDate(-2),
    participants: ["JD", "DL", "MS", "EC", "SK"],
    adminId: "DL",
    live: false,
    chat: [],
    status: "FINISHED",
    theme: "bg-gray-200 border-gray-400",
    joinText: "View",
  },
  {
    id: 5,
    title: "Project Milestone Review",
    time: createOneWeekLaterDate(),
    participants: ["JD", "SK", "DL", "MS"],
    adminId: "SK",
    live: false,
    chat: [],
    status: "UPCOMING",
    theme: "bg-blue-50 border-blue-200",
    joinText: "Waiting",
  },
];

export const findUserById = (id) => MOCK_USERS.find((u) => u.id === id);
