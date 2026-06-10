# Verification: Participant Count Fix

## Issue
The video meeting participant count was incorrect (showing 1 instead of 2) when an Admin and Employee joined the same meeting room.

## Root Cause
The `rooms` object, which stores meeting state (participants, chat history), was defined **inside** the `io.on("connection", ...)` callback in `Server/server.js`.
This meant that **every socket connection created its own isolated `rooms` object**.
- Admin joined Room 63 -> Created a `rooms` object local to Admin's socket -> Added Admin -> Sent update [Admin].
- Employee joined Room 63 -> Created a **different** `rooms` object local to Employee's socket -> Added Employee -> Sent update [Employee].
Neither user knew about the other because they were effectively in different memory spaces.

## Fix
Moved the `rooms` object definition to the **global scope** (module level) in `Server/server.js`.
Now, all socket connections share the same `rooms` state.
- Admin joins Room 63 -> Creates global `rooms[63]` -> Adds Admin.
- Employee joins Room 63 -> Finds global `rooms[63]` -> Adds Employee.
- Both receive updates with `[Admin, Employee]`.

## Status
- **Backend Code Updated:** `Server/server.js` patched.
- **Backend Restarted:** Service ID `793b1dcb-7295-4b0a-9396-6f4de4404245` is running with the fix.
- **Frontend:** No changes needed (it correctly consumes the participant list sent by backend).

## Expected Result
When Admin and Employee join the meeting:
1. Header will show **Participants (2)**.
2. Sidebar will list both users.
3. Video grid will show both users.
