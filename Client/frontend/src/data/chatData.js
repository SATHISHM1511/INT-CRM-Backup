// --- MOCK CHAT DATA ---

// USER LIST
export const users = [
    { id: "SK", name: "Sarah Kumar (TL)", role: "TL", initials: "SK", color: "#F472B6" },
    { id: "MT", name: "Mike Thompson (TL)", role: "TL", initials: "MT", color: "#60A5FA" },
    { id: "DL", name: "David Lee", role: "Developer", initials: "DL", color: "#FCD34D" },
    { id: "EC", name: "Emily Chen", role: "QA", initials: "EC", color: "#34D399" },
    { id: "JD", name: "You (Active)", role: "Employee", initials: "JD", color: "#7C3AED" },
];

// GROUP LIST
export const groups = [
    {
        id: "g-1",
        name: "Development Team",
        members: ["JD", "DL", "SK"],
        initials: "DT",
        color: "#10B981" // Custom group color
    },
    {
        id: "g-2",
        name: "QA & Support",
        members: ["EC", "SK", "MT"],
        initials: "QS",
        color: "#EF4444" // Custom group color
    },
];

// Mock message history
export const messagesData = [
    {
        sender: "Sarah Kumar (TL)",
        senderId: "SK",
        senderColor: "#F472B6",
        text: "Team, good morning! Please share your updates.",
        time: "09:10 AM",
        type: "group",
        targetId: "g-1"
    },
    {
        sender: "Mike Thompson (TL)",
        senderId: "MT",
        senderColor: "#60A5FA",
        text: "Morning team!",
        time: "09:12 AM",
        type: "group",
        targetId: "g-1"
    },
    {
        sender: "David Lee",
        senderId: "DL",
        senderColor: "#FCD34D",
        text: "Uploaded the latest design specs (PDF file).",
        time: "09:15 AM",
        type: "group",
        targetId: "g-1",
        // Dummy file object for display
        file: { name: "Design_Specs_v3.pdf", url: "#" } 
    },
    {
        sender: "You (Active)",
        senderId: "JD",
        senderColor: "#7C3AED",
        text: "Got it, reviewing now.",
        time: "09:18 AM",
        type: "group",
        targetId: "g-1"
    },
    // Example direct message
    {
        sender: "David Lee",
        senderId: "DL",
        senderColor: "#FCD34D",
        text: "Can you review my merge request?",
        time: "09:20 AM",
        type: "private",
        targetId: "JD" // Private message directed to the active user (JD)
    },
];