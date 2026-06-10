
# 📸 User Screenshot Agent - Operations Manual

This document provides step-by-step instructions for both Developers (Deploying/Sending the Agent) and End-Users (Employees installing and using the Agent).

---

## 👨‍💻 PART 1: DEVELOPER / ADMIN GUIDE
**Target Audience:** You (The Admin/Developer)
**Goal:** Prepare the Agent software to point to the live server and distribute it to employees.

### ✅ Step 1: Configure for Production (Before Sending)
Before creating the zip file for users, you MUST point the Agent to your live server URL (instead of `localhost`).

1.  Open your project folder: `crm-3/UserScreenshotAgent`.
2.  Open the file named **`.env`**.
3.  Change the `API_URL` to your real domain.
    *   **Current (Local):** `API_URL=http://localhost:5000`
    *   **Change To (Production):** `API_URL=https://your-crm-domain.com` (Replace with actual URL).
4.  Save the file.

### ✅ Step 2: Build the Executable (.exe)
Now you need to package the application into a sendable format.

1.  Open your terminal inside `crm-3/UserScreenshotAgent`.
2.  Run the build command:
    ```bash
    npm run dist
    ```
3.  Wait for it to finish. It will create a folder named `dist` inside the directory.

### ✅ Step 3: Package & Send
1.  Go to the folder: `UserScreenshotAgent/dist/win-unpacked`.
2.  **Verify:** You should see `User Screenshot Agent.exe` inside.
3.  Right-click the `win-unpacked` folder -> **Send to** -> **Compressed (zipped) folder**.
4.  Rename the zip file to something professional, e.g., `CRM_Agent_Installer_v1.zip`.
5.  **Send this .zip file** to your employees via Email, WhatsApp, or Google Drive.

---

## 🙋‍♂️ PART 2: EMPLOYEE / USER GUIDE
**Target Audience:** Employees (Admin, HR, Developers, etc.)
**Goal:** Install the agent on their laptop so their work screenshots can be tracked automatically.

### 📥 Step 1: Download & Extract
1.  Download the **`CRM_Agent_Installer_v1.zip`** file sent by your Admin.
2.  Locate the file (usually in your `Downloads` folder).
3.  **Right-Click** on the file and select **"Extract All..."**.
4.  Click "Extract" to save the folder to your location.

### 🚀 Step 2: Run the Application
1.  Open the extracted folder (e.g., `win-unpacked`).
2.  Look for the application file: **`User Screenshot Agent`** (Application/.exe).
3.  **Double-Click** the file to run it.
    *   *Note: Nothing major will pop up on the screen. The application runs quietly in the background.*
    *   *If Windows asks for firewall permission, click "Allow".*

### 🕒 Step 3: Daily Routine
1.  **Do nothing extra.** Just ensure this app is running (double-click it once when you start your computer).
2.  Go to the CRM Website and **Clock In** as usual.
3.  The system will automatically detect your computer and start capturing screenshots securely.

### ❓ Troubleshooting
*   **"Is it working?"**: If you have double-clicked the exe, it is working. You can verify with your Admin.
*   **"Do I need to login?"**: No. The app automatically identifies your machine securely. Just Clock In on the website.

---
**End of Document**
