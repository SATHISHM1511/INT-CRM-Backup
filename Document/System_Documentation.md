# CRM-3 System Documentation
**Generated on:** 2026-01-12  
**Project Name:** crm-3  
**Status:** Analysis & Documentation  

---

## 1. Executive Summary

The **crm-3** project is a comprehensive, multi-tenant SaaS CRM solution designed for company management, employee monitoring, and collaboration. It features a tiered architecture separating the Super Admin control plane ("Control Flow") from the tenant-specific CRM functionalities.

**Key capabilities include:**
- **Company & Subscription Management**: Via the Control Flow system.
- **Employee Management**: Attendance, Leave, Tasks, Projects, and Payroll/Billing.
- **Monitoring**: Automated desktop screenshot capture via an Electron Agent.
- **Collaboration**: Real-time Chat and Video Conferencing.
- **AI Integration**: Real-time voice transcription and speaker recognition during meetings using a Python-based AI server.

---

## 2. System Architecture

The ecosystem consists of **5 distinct modules** interacting to provide a seamless experience:

1.  **Client**: The main React-based web application for Company Admins and Employees.
2.  **Server**: The primary Node.js/Express backend handling business logic and databases.
3.  **Control Flow**: A dedicated stack (Frontend + Backend) for Super Admin management.
4.  **UserScreenshotAgent**: A desktop Electron application for client-side monitoring.
5.  **PythonServer**: A specialized Flask server for audio processing and AI features.

---

## 3. Module Analysis

### 3.1. Client (Frontend)

**Path**: `crm-3/Client/frontend`

#### Purpose
The primary user interface for Company Admins and Employees to interact with the CRM. It serves two distinct roles:
-   **Admin Panel**: Management of employees, billing, projects, and settings.
-   **Employee Panel**: Personal dashboard for attendance, tasks, chat, and meetings.

#### Technologies
-   **Framework**: React 19 (Vite)
-   **Styling**: TailwindCSS, Vanilla CSS
-   **State/Logic**: Context API (Auth, Socket, Notification, Accessibility)
-   **Routing**: React Router DOM v7
-   **Real-time**: Socket.io-client

#### Key Features
-   **Dashboards**: Role-specific views (Admin vs Employee).
-   **Modules**: Attendance, Leave, Video Conference, Tasks, Projects, Chat.
-   **Billing Hub**: Integration for subscription management.
-   **Documents**: File management system.

---

### 3.2. Server (Core Backend)

**Path**: `crm-3/Server`

#### Purpose
The backbone of the CRM, managing data persistence, authentication, and real-time communication for the Client and Agent.

#### Technologies
-   **Runtime**: Node.js
-   **Framework**: Express.js
-   **Database**: PostgreSQL (via `pg` and `Sequelize` ORM)
-   **Real-time**: Socket.io
-   **Auth**: JWT, Bcrypt
-   **Utilities**: Nodemailer (Email), PdfKit (Reports), Multer (Uploads)

#### Folder Structure
-   `controllers/`: Business logic for Auth, Time, Reports, etc.
-   `routes/`: API endpoints (`/api/auth`, `/api/time`, `/api/admin`, etc.).
-   `models/`: Sequelize schemas (Employee, Timelog, Subscription).
-   `cron/`: Scheduled tasks (EOD reports, Screenshots, Birthday reminders).
-   `uploads/`: Local storage for files and screenshots.

#### Key Services
-   **Auth Service**: Handles login for Employees and Admins.
-   **Screenshot Service**: Processes uploads from the Agent.
-   **WebRTC Signaling**: Manages connections for video calls.
-   **Billing**: Manages subscription plans and payments.

---

### 3.3. Control Flow (Super Admin System)

**Path**: `crm-3/Control Flow`

#### Purpose
A "Super Admin" control plane that sits above the standard CRM. It manages the creation of Companies (Tenants) and oversees the entire platform's health.

#### Components
1.  **Frontend** (`Control Flow/frontend`):
    -   **Tech**: React 18, Vite, TailwindCSS.
    -   **Features**: Company Management, Global Announcements, System Activity Logs, Support Tickets.
2.  **Backend** (`Control Flow/backend`):
    -   **Tech**: Node.js, Express, PostgreSQL.
    -   **Role**: Manages the "Super Admin" database, separate from the tenant data in some aspects, ensuring high-level oversight.

---

### 3.4. UserScreenshotAgent

**Path**: `crm-3/UserScreenshotAgent`

#### Purpose
A desktop background service that ensures compliance by capturing screen activity of employees.

#### Technologies
-   **Framework**: Electron
-   **Libraries**: `screenshot-desktop`, `node-schedule`, `node-machine-id`
-   **Protocol**: Socket.io-client (Command & Control), Axios (Uploads)

#### Workflow
1.  **Registration**: on startup, registers with the Server using a Machine ID.
2.  **Binding**: Binds to a specific Employee ID based on server logic.
3.  **Capture**: Listens for `capture:screenshot` events via Socket.io.
4.  **Upload**: Captures screen and POSTs the image to the Server securely.

---

### 3.5. PythonServer (AI Service)

**Path**: `crm-3/PythonServer`

#### Purpose
Provides advanced AI capabilities for the Video Conferencing feature (Meet).

#### Technologies
-   **Language**: Python
-   **Framework**: Flask, Flask-SocketIO
-   **AI Models**: OpenAI Whisper (Speech-to-Text), Scikit-learn (Speaker Recognition/KNN).
-   **Audio**: Librosa, FFMPEG.

#### Functionality
-   **Real-time Transcription**: Processes audio chunks via WebSocket.
-   **Speaker Recognition**: Identifies who is speaking using MFCC feature extraction and KNN classification.
-   **Translation**: Translates transcribed text to English (via Google Translator).

---

## 4. Application Flow & Interactions

### 1. Onboarding & Tenant Creation
-   **Logic**: A Super Admin creates a "Company" in **Control Flow**.
-   This enables the Company Admin to log in to the main **Client** application.

### 2. Employee Routine
-   **Login**: Employee logs in via **Client**.
-   **Agent**: Employee starts the **UserScreenshotAgent** on their desktop. The agent binds to their account.
-   **Attendance**: Employee "Punches In" on the Web Client.
-   **Monitoring**: The Server's Cron job triggers random screenshot requests -> Agent captures -> Uploads to Server.

### 3. Meetings (Video Conference)
-   **Signaling**: **Server** (Socket.io) handles WebRTC connection handshake between clients.
-   **AI Processing**: Audio stream is sent to **PythonServer**.
-   **Feedback**: **PythonServer** returns real-time transcriptions/speaker IDs to the **Server**, which broadcasts them back to the meeting participants in **Client**.

---

## 5. Security & Isolation

-   **Tenant Isolation**: Data is filtered by `company_name` or `company_id` to prevent cross-tenant data leakage.
-   **Agent Security**: Uses a shared secret and unique Machine IDs to authenticate uploads.
-   **Role-Based Access**: Strict separation between Employee, Company Admin, and Super Admin routes.

---

\*End of Documentation\*
