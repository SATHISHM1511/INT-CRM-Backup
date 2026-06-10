const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Target Path
const outputDir = path.join(__dirname, '../../Document');
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}
const outputPath = path.join(outputDir, 'CRM3_System_Architecture.pdf');

// Create Document
const doc = new PDFDocument({ margin: 50 });
doc.pipe(fs.createWriteStream(outputPath));

// Helper for formatting
function addHeader(text) {
    doc.moveDown(1.5);
    doc.font('Helvetica-Bold').fontSize(18).text(text);
    doc.moveDown(0.5);
}

function addSubHeader(text) {
    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(14).text(text);
    doc.moveDown(0.3);
}

function addBody(text) {
    doc.font('Helvetica').fontSize(12).text(text, {
        align: 'justify',
        lineGap: 4
    });
    doc.moveDown(0.5);
}

function addBullet(text) {
    doc.font('Helvetica').fontSize(12).text(`• ${text}`, {
        indent: 20,
        align: 'left'
    });
}

function addCode(text) {
    doc.font('Courier').fontSize(10).text(text, {
        indent: 20
    });
    doc.moveDown(0.3);
}

// ================= CONTENT =================

// Title Page
doc.fontSize(28).font('Helvetica-Bold').text('CRM-3 System Documentation', { align: 'center' });
doc.moveDown();
doc.fontSize(14).font('Helvetica').text('Comprehensive Architecture & Logic Analysis', { align: 'center' });
doc.moveDown(2);
doc.fontSize(12).text(`Generated Date: ${new Date().toISOString().split('T')[0]}`, { align: 'center' });
doc.text('Project: crm-3', { align: 'center' });

doc.addPage();

// 1. Executive Summary
addHeader('1. Executive Summary');
addBody('The crm-3 project is a comprehensive, multi-tenant SaaS CRM solution designed for company management, employee monitoring, and collaboration. It features a tiered architecture separating the Super Admin control plane ("Control Flow") from the tenant-specific CRM functionalities.');
addBody('The system is composed of five distinct modules working in unison to provide real-time communication, automated monitoring, and business management capabilities.');

// 2. High-Level Architecture
addHeader('2. High-Level Architecture');
addBody('The ecosystem consists of the following isolated but interconnected components:');

addSubHeader('Core Components:');
addBullet('Client (Frontend): main web application for Admins and Employees.');
addBullet('Server (Backend): API, Database, and Signaling server.');
addBullet('Control Flow: Specialized Super-Admin SaaS management layer.');
addBullet('UserScreenshotAgent: Electron-based desktop monitoring agent.');
addBullet('PythonServer: AI-powered service for meeting transcriptions.');

// 3. Module Analysis
addHeader('3. Module Analysis');

// 3.1 Client
addSubHeader('3.1. Client (Frontend)');
addBody('Location: crm-3/Client/frontend');
addBody('Technologies: React 19, Vite, TailwindCSS, Socket.io-client');
addBody('Purpose:');
addBody('The Client is the primary interface. It serves two main roles based on authentication:');
addBullet('Admin Panel: For managing employees, projects, billing, and settings.');
addBullet('Employee Panel: For daily operations like attendance, tasks, and chat.');
addBody('Key Features:');
addBullet('Real-time Communication (Chat & Video)');
addBullet('Attendance Tracking (Punch In/Out)');
addBullet('Billing Hub (Subscription Management)');
addBullet('Document Management System');

// 3.2 Server
addSubHeader('3.2. Server (Core Backend)');
addBody('Location: crm-3/Server');
addBody('Technologies: Node.js, Express, PostgreSQL (Sequelize), Socket.io');
addBody('Purpose:');
addBody('The central hub of the application. It handles all business logic, data persistence, and real-time event broadcasting.');
addBody('Key Responsibilities:');
addBullet('Authentication (JWT) for Employees and Admins.');
addBullet('Screenshot Processing: Receives images from Agent, stores in /uploads.');
addBullet('WebRTC Signaling: Facilitates P2P connections for video calls.');
addBullet('Cron Jobs: Handles End-of-Day (EOD) reports and screenshot schedules.');
addBullet('Database Management: Syncs models for Attendance, Leave, etc.');

// 3.3 Control Flow
addSubHeader('3.3. Control Flow (Super Admin)');
addBody('Location: crm-3/Control Flow');
addBody('Purpose:');
addBody('A dedicated SaaS management layer that sits above the individual tenant CRMs. It allows the platform owner to manage companies, plans, and global settings.');
addBody('Structure:');
addBullet('Backend (Node.js/Express): Separate database/schema for SaaS management.');
addBullet('Frontend (React): Dashboard for Super Admins to view system health.');

// 3.4 UserScreenshotAgent
addSubHeader('3.4. UserScreenshotAgent');
addBody('Location: crm-3/UserScreenshotAgent');
addBody('Technologies: Electron, Node-Schedule, node-machine-id');
addBody('Purpose:');
addBody('A desktop application installed on employee machines. It is responsible for complying with the monitoring policy.');
addBody('Workflow:');
addBullet('1. Starts and registers with the Server using a unique Machine ID.');
addBullet('2. Binds to the logged-in Employee ID.');
addBullet('3. Listens for "capture:screenshot" socket events.');
addBullet('4. Captures the screen securely and uploads it to the Server.');

// 3.5 PythonServer
addSubHeader('3.5. PythonServer (AI Service)');
addBody('Location: crm-3/PythonServer');
addBody('Technologies: Python, Flask, OpenAI Whisper, Scikit-learn');
addBody('Purpose:');
addBody('Provides advanced Intelligence features for video meetings.');
addBody('Capabilities:');
addBullet('Real-time Speech-to-Text (Transcription) using Whisper.');
addBullet('Speaker Recognition using MFCC analysis and KNN.');
addBullet('Real-time Translation (via Google Translator fallback).');

doc.addPage();

// 4. Data Flow & Interactions
addHeader('4. Data Flow & Interactions');

addSubHeader('A. Authentication Flow');
addBody('Users authenticate via the Client. The Server verifies credentials against PostgreSQL. Upon success, a JWT is issued. The Socket connection is established immediately, joining specific rooms (e.g., "company_X", "emp_Y").');

addSubHeader('B. Monitoring Flow');
addBody('1. Server Cron job triggers a schedule check.');
addBody('2. Server emits "capture:screenshot" to the specific Employee Agent via Socket.io.');
addBody('3. Agent captures the desktop and POSTs the image to /api/upload/agent-screenshot.');
addBody('4. Server validates the Agent Secret and stores the file.');

addSubHeader('C. Meeting Flow');
addBody('When a video call starts:');
addBody('1. Client connects to Server Socket for signaling (Offer/Answer/ICE).');
addBody('2. Audio streams are forwarded to the PythonServer.');
addBody('3. PythonServer processes audio chunks, identifies the speaker, and generates text.');
addBody('4. Transcripts are sent back to the Client via the Server for live subtitles.');

// 5. Conclusion
addHeader('5. Conclusion');
addBody('The crm-3 system is a robust, modular application. It leverages specialized services (Electron for hardware access, Python for AI, Node.js for I/O) to deliver a modern, high-performance CRM experience. The separation of the "Control Flow" allows for scalable SaaS management independent of tenant operations.');

// Finalize
doc.end();
console.log(`PDF Generated successfully at: ${outputPath}`);
