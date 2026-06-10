// controllers/meetingController.js
import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import axios from "axios";
import FormData from "form-data";
import { fileURLToPath } from "url";
import PDFDocument from "pdfkit";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from "docx";
import { encodeMeetingId, decodeMeetingId } from "../utils/meetingHelper.js";
import { notifyUser } from "./moduleStatusController.js";
import { exec } from "child_process";
import { promisify } from "util";
const execPromise = promisify(exec);


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, "../uploads/videos");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Expected: meeting_ID_DATE_TIME.mp4
    // We can trust the client filename or regenerate it.
    // Let's regenerate to ensure consistency: meeting_{id}_{timestamp}.mp4
    const meetingId = req.body.meetingId || "unknown";
    const date = new Date().toISOString().replace(/[:.]/g, "-");
    cb(null, `meeting_${meetingId}_${date}${path.extname(file.originalname)}`);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 * 1024 } // 5GB
});

/**
 * UPLOAD RECORDING & TRIGGER TRANSCRIPTION
 */
export const uploadMeetingRecording = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const { meetingId } = req.body;
    const userEmail = req.user.email;
    const userName = req.user.name || req.user.employee_name;
    const companyName = req.user.company_name;

    let filePath = req.file.path;
    let fileName = req.file.filename;

    // --- 1. RESOLVE PARTICIPANTS ---
    let participants = [userName]; // Default to uploader

    // Check if client sent actual participant list (JSON string)
    if (req.body.participants) {
      try {
        const clientParticipants = JSON.parse(req.body.participants);
        if (Array.isArray(clientParticipants) && clientParticipants.length > 0) {
          participants = clientParticipants;
          console.log("Using client-provided participant list:", participants);
        }
      } catch (e) {
        console.warn("Failed to parse client participants:", e);
      }
    }

    // Decrypt ID if encrypted
    let realMeetingId = meetingId;
    if (meetingId && isNaN(meetingId) && meetingId !== 'unknown' && meetingId !== 'manual_upload') {
      realMeetingId = decodeMeetingId(meetingId);
    }
    
    // Ensure numeric ID for DB insertion (or NULL for manual uploads)
    if (isNaN(realMeetingId) || realMeetingId === 'unknown' || realMeetingId === 'manual_upload') {
        realMeetingId = null;
    }

    // --- 2. UNIQUE SESSION HANDLING (CRITICAL FIX) ---
    // Instead of overwriting or finding existing, we ALWAYS rename with timestamp 
    // and INSERT NEW ROW to treat this as a unique session.

    if (realMeetingId && realMeetingId !== 'unknown' && realMeetingId !== 'manual_upload') {
      try {
        // Fetch Meeting Title
        const meetingRes = await pool.query(`SELECT title FROM meetings WHERE id = $1`, [realMeetingId]);
        if (meetingRes.rows.length > 0) {
          const meetingTitle = meetingRes.rows[0].title;
          const sanitizedTitle = meetingTitle.replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_');
          const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
          const ext = path.extname(req.file.originalname);

          // NEW NAMING CONVENTION: Title_Date_Time_Unique.mp4
          const newFileName = `${sanitizedTitle}_${timestamp}${ext}`;
          const newFilePath = path.join(uploadDir, newFileName);

          // Rename file
          fs.renameSync(filePath, newFilePath);
          filePath = newFilePath;
          fileName = newFileName;
        }

        // Fetch Participants from DB ONLY IF we didn't get them from client
        if (participants.length <= 1 && (!req.body.participants)) {
          const partRes = await pool.query(`SELECT employee_name FROM meeting_participants WHERE meeting_id = $1`, [realMeetingId]);
          if (partRes.rows.length > 0) {
            participants = partRes.rows.map(r => r.employee_name).filter(n => n);
          }
        }
      } catch (err) {
        console.error("Failed to fetch meeting details:", err);
      }
    }

    // De-duplicate participants
    participants = [...new Set(participants)];

    if (userName && participants.includes(userName)) {
      participants = [userName, ...participants.filter(p => p !== userName)];
    } else if (userName) {
      participants.unshift(userName);
    }

    // 3. ALWAYS INSERT NEW RECORD (No updates/overwrites)
    // This ensures each "Start/Stop" cycle creates a standalone entry
// 3. ALWAYS INSERT NEW RECORD (No updates/overwrites)
const initialDuration = req.body.duration || '00:00:00';

// ✅ Validate meeting exists to prevent FK violation
let safeMeetingId = realMeetingId;

if (realMeetingId && realMeetingId !== 'unknown' && realMeetingId !== 'manual_upload') {
  const meetCheck = await pool.query(
    `SELECT id FROM meetings WHERE id = $1`,
    [realMeetingId]
  );

  if (meetCheck.rows.length === 0) {
    console.warn("Meeting not found, inserting NULL meeting_id");
    safeMeetingId = null;
  }
}

const insertRes = await pool.query(
  `INSERT INTO meeting_recordings 
    (meeting_id, file_path, file_name, uploaded_by, company_name, transcript_text, duration, uploaded_at, speaker_timeline)
   VALUES ($1, $2, $3, $4, $5, 'Processing...', $6, NOW(), $7) RETURNING *`,
  [safeMeetingId, filePath, fileName, userEmail, companyName, initialDuration, req.body.speaker_timeline || null]
);
    // const recordingId = insertRes.rows[0].id; // Not used yet

    // 4. Return success immediately
    res.json({ message: "Recording session uploaded successfully.", recording: insertRes.rows[0] });

  } catch (err) {
    console.error("Upload Recording Error:", err);
    if (!res.headersSent) res.status(500).json({ error: "Server error" });
  }
};

/**
 * FINALIZE MEETING RECORDINGS (Process Each Pending Session)
 * Called by server.js when room is empty
 * This now processes EACH "Processing..." file independently,
 * assuming each upload is a full session file (start -> stop).
 */
/**
 * FINALIZE MEETING RECORDINGS (Process Each Pending Session)
 * Called by server.js when room is empty
 * This now aggregates ALL "Processing..." files for a meeting into ONE transcription session.
 */
export const finalizeMeetingRecording = async (meetingId) => {
  try {
    console.log(`[Finalize] Checking for pending recordings for Meeting ID: ${meetingId}`);

    // ✅ Decode hex meeting id
    const numericMeetingId = decodeMeetingId(meetingId);

    if (!numericMeetingId || isNaN(numericMeetingId)) {
      console.log(`[Finalize] Invalid/undecodable meetingId: ${meetingId}`);
      return;
    }

    // ✅ Verify meeting exists
    const meeting = await pool.query(
      `SELECT id FROM meetings WHERE id = $1`,
      [numericMeetingId]
    );

    if (meeting.rows.length === 0) {
      console.log(`[Finalize] Meeting not found for id: ${numericMeetingId}`);
      return;
    }

    // ✅ Fetch recordings using numeric id
    const recs = await pool.query(
      `SELECT * FROM meeting_recordings 
       WHERE meeting_id = $1 
       AND transcript_text = 'Processing...' 
       ORDER BY uploaded_at ASC`,
      [numericMeetingId]
    );

    if (recs.rows.length === 0) {
      console.log(`[Finalize] No pending recordings`);
      return;
    }

    console.log(`[Finalize] Found ${recs.rows.length} segments`);

    await processAggregatedRecordings(recs.rows);

  } catch (err) {
    console.error("[Finalize] Error:", err);
  }
};


/**
 * Helper to Process Multiple Recording Segments as one (Merge + Transcribe)
 */
const processAggregatedRecordings = async (segments) => {
  if (!segments || segments.length === 0) return;

  const firstRec = segments[0];
  const { meeting_id, company_name } = firstRec;
  const recordingIds = segments.map(s => s.id);
  const filePaths = segments.map(s => s.file_path).filter(p => fs.existsSync(p));

  if (filePaths.length === 0) {
    console.error(`[Process] All files missing for recordings: ${recordingIds}`);
    await pool.query(`UPDATE meeting_recordings SET transcript_text = 'Failed: Files Missing' WHERE id = ANY($1)`, [recordingIds]);
    return;
  }

  console.log(`[Process] Processing ${filePaths.length} segments for Meeting ${meeting_id}`);

  try {
    // A. Fetch Participants (for diarization)
    let participants = [];
    try {
      const pRes = await pool.query(`SELECT employee_name FROM meeting_participants WHERE meeting_id = $1`, [meeting_id]);
      participants = pRes.rows.map(r => r.employee_name).filter(n => n);
    } catch (e) { console.warn("Participants fetch failed", e); }

    // B. Reconstruct Combined Speaker Timeline (for diarization)
    let combinedTimeline = [];
    let currentTimeOffset = 0;

    for (const seg of segments) {
      if (seg.speaker_timeline) {
        try {
          const timeline = typeof seg.speaker_timeline === 'string' ? JSON.parse(seg.speaker_timeline) : seg.speaker_timeline;
          if (Array.isArray(timeline)) {
            timeline.forEach(t => {
              combinedTimeline.push({
                name: t.name,
                start: t.start + currentTimeOffset,
                end: t.end + currentTimeOffset
              });
            });
          }
        } catch (e) { console.warn("Failed to parse timeline for segment", seg.id, e); }
      }

      // Estimate duration of segment to shift next one
      // We can use ffprobe here for precision if needed, but for now we'll assume sequential concat
      // If we don't have duration in DB, we'll try to get it
      try {
        const { stdout } = await execPromise(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${seg.file_path}"`);
        currentTimeOffset += parseFloat(stdout) || 0;
      } catch (e) { 
        console.warn("ffprobe failed for", seg.file_path, e);
        // Fallback: parse duration string 'HH:MM:SS' if possible, but that's meeting duration, not segment
      }
    }

    // C. Call Python Service with ALL segments
    const formData = new FormData();
    formData.append('file_paths', JSON.stringify(filePaths)); 
    formData.append('participants', JSON.stringify(participants));
    formData.append('speaker_timeline', JSON.stringify(combinedTimeline));

    console.log(`[Process] Sending request to Python Server for transcription...`);
    const pythonRes = await axios.post(`${process.env.PYTHON_SERVER_URL}/transcribe-multi`, formData, {
      headers: { ...formData.getHeaders() },
      timeout: 0 // infinity
    });

    const { transcript, duration, merged_file_path, summary_text } = pythonRes.data;
    console.log(`[Process] Python Server returned transcript. Duration: ${duration}`);

    // C. Generate PDF/DOCX for the merged result
    const finalPath = (merged_file_path && fs.existsSync(merged_file_path)) ? merged_file_path : filePaths[0];
    const baseName = finalPath.substring(0, finalPath.lastIndexOf("."));
    const pdfPath = `${baseName}.pdf`;
    const docxPath = `${baseName}.docx`;

    // PDF Generation
    try {
      const doc = new PDFDocument();
      const writeStream = fs.createWriteStream(pdfPath);
      doc.pipe(writeStream);
      doc.fontSize(20).font('Helvetica-Bold').text("Minutes of Meeting", { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).font('Helvetica');
      const pdfText = (transcript || "").replace(/\*\*Minutes of Meeting\*\*\s*/g, "");
      doc.text(pdfText, { align: 'left' });
      doc.end();
      await new Promise(resolve => writeStream.on('finish', resolve));
    } catch (e) { console.error("PDF Gen Error:", e); }

    // DOCX Generation
    try {
      const docText = (transcript || "").replace(/\*\*Minutes of Meeting\*\*\s*/g, "");
      const lines = docText.split('\n');
      const docChildren = [
        new Paragraph({ text: "Minutes of Meeting", heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }),
        new Paragraph({ text: "" })
      ];
      lines.forEach(line => {
        const isSpeaker = line.trim().endsWith(":");
        const isTimestamp = /^\d{2}:\d{2}:\d{2}$/.test(line.trim());
        docChildren.push(new Paragraph({
          children: [new TextRun({ text: line, bold: isSpeaker, italics: isTimestamp, size: 24 })],
          spacing: { after: 100 }
        }));
      });
      const doc = new Document({ sections: [{ children: docChildren }] });
      const buffer = await Packer.toBuffer(doc);
      fs.writeFileSync(docxPath, buffer);
    } catch (e) { console.error("DOCX Gen Error:", e); }

    // D. Update DB
    // 1. Update the FIRST row with all final data
    await pool.query(
      `UPDATE meeting_recordings 
       SET transcript_text = $1, duration = $2, file_path = $3, summary_text = $4, uploaded_at = NOW() 
       WHERE id = $5`,
      [transcript, duration, finalPath, summary_text || null, firstRec.id]
    );

    // 2. Clear out other segments and their files so they don't show as independent recordings
    if (recordingIds.length > 1) {
      const otherIds = recordingIds.slice(1);
      await pool.query(`DELETE FROM meeting_recordings WHERE id = ANY($1)`, [otherIds]);

      // Cleanup redundant files on disk
      for (const seg of segments) {
        if (seg.file_path !== finalPath && fs.existsSync(seg.file_path)) {
          try { fs.unlinkSync(seg.file_path); } catch (e) { console.warn("Cleanup redundant file failed:", e); }
        }
      }
    }

    console.log(`[Process] Completed Meeting ID: ${meeting_id}`);

  } catch (err) {
    console.error(`[Process] Failed for Meeting ${meeting_id}:`, err);
    const errMsg = err.response?.data?.error || err.message;
    await pool.query(`UPDATE meeting_recordings SET transcript_text = $1 WHERE id = ANY($2)`, [`Failed: ${errMsg}`, recordingIds]);
  }
};


/**
 * GET RECORDINGS (User Isolated)
 */
// GET RECORDINGS (Role Based Visibility)
export const getMeetingRecordings = async (req, res) => {
  try {
    const userEmail = req.user.email;
    const userRole = req.user.role;
    const companyName = req.user.company_name;

    let query = "";
    let params = [];

    if (userRole === 'admin') {
      // 1. ADMIN: See ALL recordings for the company
      // 1. ADMIN: See ALL recordings for the company
      query = `
        SELECT mr.id, mr.meeting_id, mr.file_name, mr.uploaded_by, mr.uploaded_at, mr.transcript_text, mr.duration, mr.company_name, mr.summary_text,
          COALESCE(
            mr.captions_text, 
            (SELECT string_agg(captions_text, '') 
             FROM meeting_recordings mr2 
             WHERE mr2.meeting_id = mr.meeting_id 
             AND mr2.captions_text IS NOT NULL 
             AND mr2.captions_text != '')
          ) as captions_text
        FROM meeting_recordings mr 
        WHERE mr.company_name = $1 
        AND (mr.file_path != 'N/A' OR NOT EXISTS (SELECT 1 FROM meeting_recordings mr3 WHERE mr3.meeting_id = mr.meeting_id AND mr3.file_path != 'N/A'))
        ORDER BY mr.uploaded_at DESC
      `;
      params = [companyName];
    } else {
      // 2. EMPLOYEE: See Own Recordings OR Scheduled Meetings (Invited)
      // Use DISTINCT to avoid duplicates if user is both uploader and participant
        // Fetch recordings along with any captions associated with the meeting session
        // (Captions might be stored in a separate record created by the live-caption handler)
        query = `
          SELECT 
            mr.id, mr.meeting_id, mr.file_name, mr.uploaded_by, mr.uploaded_at, mr.transcript_text, mr.duration, mr.company_name, mr.summary_text,
            COALESCE(
              mr.captions_text, 
              (SELECT string_agg(captions_text, '') 
               FROM meeting_recordings mr2 
               WHERE mr2.meeting_id = mr.meeting_id 
               AND mr2.captions_text IS NOT NULL 
               AND mr2.captions_text != '')
            ) as captions_text
          FROM meeting_recordings mr
          LEFT JOIN meeting_participants mp ON mp.meeting_id = mr.meeting_id
          WHERE mr.company_name = $1
          AND (
            mr.uploaded_by = $2 
            OR 
            mp.employee_email = $2
          )
          AND (mr.file_path != 'N/A' OR NOT EXISTS (SELECT 1 FROM meeting_recordings mr3 WHERE mr3.meeting_id = mr.meeting_id AND mr3.file_path != 'N/A'))
          ORDER BY mr.uploaded_at DESC
        `;
      params = [companyName, userEmail];
    }

    const result = await pool.query(query, params);
    res.json({ recordings: result.rows });
  } catch (err) {
    console.error("Get Recordings Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * SERVE RECORDING FILE
 */
export const startVideoStream = async (req, res) => {
  try {
    const { id } = req.params;
    const userEmail = req.user.email;
    const userRole = req.user.role;
    const companyName = req.user.company_name;

    // Verify Access logic similar to List
    // But simpler: just check existence + company
    // For strict security, we should run the same join check, but for performance, company check might be enough?
    // Let's do a robust check:

    let accessQuery = "";
    let params = [];

    if (userRole === 'admin') {
      accessQuery = `SELECT file_path FROM meeting_recordings WHERE id=$1 AND company_name=$2`;
      params = [id, companyName];
    } else {
      accessQuery = `
         SELECT mr.file_path 
         FROM meeting_recordings mr
         LEFT JOIN meeting_participants mp ON mp.meeting_id = mr.meeting_id
         WHERE mr.id = $1 AND mr.company_name = $2
         AND (mr.uploaded_by = $3 OR mp.employee_email = $3)
         LIMIT 1
       `;
      params = [id, companyName, userEmail];
    }

    const rec = await pool.query(accessQuery, params);

    if (rec.rows.length === 0) return res.status(403).json({ error: "Access denied or file not found" });

    const videoPath = rec.rows[0].file_path;
    if (!fs.existsSync(videoPath)) return res.status(404).json({ error: "File missing on disk" });

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(videoPath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (err) {
    console.error("Stream Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * DELETE RECORDING
 */
export const deleteMeetingRecording = async (req, res) => {
  try {
    const { id } = req.params;
    const userEmail = req.user.email;
    const userRole = req.user.role;

    // 1. Fetch Recording First
    const recQuery = await pool.query(
      `SELECT * FROM meeting_recordings WHERE id=$1`,
      [id]
    );

    if (recQuery.rows.length === 0) {
      return res.status(404).json({ error: "Recording not found" });
    }

    const recording = recQuery.rows[0];

    // 2. CHECK PERMISSION: Admin OR Uploader
    const isOwner = recording.uploaded_by === userEmail;
    const isAdmin = userRole === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: "Permission denied. Only Host or Admin can delete." });
    }

    const { file_path } = recording;
    const baseName = file_path.substring(0, file_path.lastIndexOf("."));
    const pdfPath = `${baseName}.pdf`;
    const docxPath = `${baseName}.docx`;

    // 3. Delete file from disk
    [file_path, pdfPath, docxPath].forEach(p => {
      if (p && fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch (e) { console.error("Del err:", e); }
      }
    });

    // 4. Delete from DB
    await pool.query(`DELETE FROM meeting_recordings WHERE id=$1`, [id]);

    res.json({ message: "Recording deleted successfully" });
  } catch (err) {
    console.error("Delete Recording Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * DOWNLOAD RECORDING FILE (PDF / DOCX)
 */
/**
 * DOWNLOAD RECORDING FILE (PDF / DOCX)
 */
export const downloadRecordingFile = async (req, res) => {
  try {
    const { id, type } = req.params; // type: 'pdf', 'docx', 'word', or 'video'
    const userEmail = req.user.email;
    const userRole = req.user.role;
    const companyName = req.user.company_name;

    // Verify Access logic (Same as stream/list)
    let accessQuery = "";
    let params = [];

    if (userRole === 'admin') {
      // 1. ADMIN: Can download any file in company
      accessQuery = `SELECT file_path, file_name FROM meeting_recordings WHERE id=$1 AND company_name=$2`;
      params = [id, companyName];
    } else {
      // 2. EMPLOYEE: Can download ONLY if Owner OR Participant
      accessQuery = `
        SELECT mr.file_path, mr.file_name
        FROM meeting_recordings mr
        LEFT JOIN meeting_participants mp ON mp.meeting_id = mr.meeting_id
        WHERE mr.id = $1 AND mr.company_name = $2
        AND (mr.uploaded_by = $3 OR mp.employee_email = $3)
        LIMIT 1
      `;
      params = [id, companyName, userEmail];
    }

    const rec = await pool.query(accessQuery, params);

    if (rec.rows.length === 0) return res.status(404).json({ error: "File not found or access denied" });

    const videoPath = rec.rows[0].file_path;
    const baseName = videoPath.substring(0, videoPath.lastIndexOf("."));
    const fileNameNoExt = rec.rows[0].file_name.replace(/\.[^/.]+$/, "");

    let targetPath = "";
    let downloadName = "";
    let contentType = "";

    if (type === 'pdf') {
      targetPath = `${baseName}.pdf`;
      downloadName = `${fileNameNoExt}.pdf`;
      contentType = "application/pdf";
    } else if (type === 'docx' || type === 'word') {
      targetPath = `${baseName}.docx`;
      downloadName = `${fileNameNoExt}.docx`;
      contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    } else if (type === 'video') {
      targetPath = videoPath;
      downloadName = rec.rows[0].file_name;
      contentType = "video/mp4";
    } else if (type === 'summary') {
      // Generate summary file on the fly from DB content if possible, or assume it was saved.
      // Since we store summary in DB (summary_text), we should serve it from text.
      // But this function expects a file path.
      // Strategy: Retrieve `summary_text` from DB, write to temp file, send it.

      // Let's refactor:
      // We need to fetch summary_text first. The current query only fetches file_path.
      // We need to modify the accessQuery above to include summary_text, or do a separate query.
      // For simplicity, let's fetch summary_text here.

      const sumRes = await pool.query(`SELECT summary_text, file_name FROM meeting_recordings WHERE id=$1`, [id]);
      if (sumRes.rows.length === 0 || !sumRes.rows[0].summary_text) {
        return res.status(404).json({ error: "Summary not available" });
      }

      const summaryText = sumRes.rows[0].summary_text;
      const cleanName = sumRes.rows[0].file_name.replace(/_\d{4}-\d{2}-\d{2}T[\d-]*Z?(\.[a-zA-Z0-9]+)$/, '$1').replace(/\.[^/.]+$/, "");
      downloadName = `${cleanName}_summary.txt`;
      contentType = "text/plain";

      // Send directly
      res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
      res.setHeader("Content-Type", contentType);
      return res.send(summaryText);
    } else if (type === 'captions-pdf' || type === 'captions-word') {
      // 3. CAPTIONS LOGIC: Retrieve from THIS row or aggregate from MEETING
      const recQuery = await pool.query(`
        SELECT mr.captions_text, mr.meeting_id, mr.file_name, mr.uploaded_at,
          (SELECT string_agg(captions_text, '') 
           FROM meeting_recordings mr2 
           WHERE mr2.meeting_id = mr.meeting_id 
           AND mr2.captions_text IS NOT NULL 
           AND mr2.captions_text != '') as aggregated_captions
        FROM meeting_recordings mr 
        WHERE mr.id = $1
      `, [id]);
      
      const record = recQuery.rows[0];
      const captionsText = record.captions_text || record.aggregated_captions;

      if (!captionsText || captionsText === "N/A" || captionsText === "") {
        return res.status(404).json({ error: "No captions available for this recording" });
      }

      const cleanName = record.file_name.replace(/(_\d{4}-\d{2}-\d{2}T[\d-]*Z?(\.[a-zA-Z0-9]+)$)|(^live_captions_)/g, '$1').replace(/\.[^/.]+$/, "");

      if (type === 'captions-pdf') {
        // ── Parse JSON bubbles → human-readable conversation ──────────────
        const formatCaptionsForExport = (raw) => {
          try {
            const bubbles = JSON.parse(raw);
            if (Array.isArray(bubbles) && bubbles.length > 0 && bubbles[0].speaker) {
              return bubbles.map(b => `${b.speaker}${b.timestamp ? ` (${b.timestamp})` : ''}\n${b.text}`).join('\n\n');
            }
          } catch {}
          // Fallback: legacy plain-text (already readable)
          return raw;
        };

        const formattedText = formatCaptionsForExport(captionsText);

        const doc = new PDFDocument({ margin: 50 });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${cleanName}_captions.pdf"`);
        doc.pipe(res);

        // Title
        doc.fontSize(18).font('Helvetica-Bold').text("Live Meeting Captions", { align: 'center' });
        doc.moveDown(1.5);

        // Conversation blocks
        const blocks = formattedText.split('\n\n');
        blocks.forEach(block => {
          const lines = block.split('\n');
          if (lines.length >= 2) {
            // Speaker + timestamp line (bold)
            doc.fontSize(11).font('Helvetica-Bold').text(lines[0], { continued: false });
            // Caption text line (normal)
            doc.fontSize(11).font('Helvetica').text(lines.slice(1).join('\n'), { indent: 0 });
          } else {
            doc.fontSize(11).font('Helvetica').text(block);
          }
          doc.moveDown(0.8);
        });

        doc.end();
        return;
      } else {
        // ── captions-word ─────────────────────────────────────────────────
        const formatCaptionsForExport = (raw) => {
          try {
            const bubbles = JSON.parse(raw);
            if (Array.isArray(bubbles) && bubbles.length > 0 && bubbles[0].speaker) {
              return bubbles.map(b => ({
                header: `${b.speaker}${b.timestamp ? ` (${b.timestamp})` : ''}`,
                body: b.text
              }));
            }
          } catch {}
          // Fallback: parse legacy "SPEAKER: text" plain-text lines as blocks
          return raw.split('\n').filter(Boolean).map(line => {
            const sep = line.indexOf(': ');
            if (sep !== -1) return { header: line.substring(0, sep), body: line.substring(sep + 2) };
            return { header: null, body: line };
          });
        };

        const blocks = formatCaptionsForExport(captionsText);

        const docChildren = [
          new Paragraph({ text: "Live Meeting Captions", heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }),
          new Paragraph({ text: "" })
        ];

        blocks.forEach(block => {
          if (block.header) {
            // Speaker + timestamp — bold
            docChildren.push(new Paragraph({
              children: [new TextRun({ text: block.header, bold: true, size: 24 })],
              spacing: { after: 40 }
            }));
          }
          // Caption text — normal
          docChildren.push(new Paragraph({
            children: [new TextRun({ text: block.body, size: 24 })],
            spacing: { after: 200 }   // Extra space between bubbles
          }));
        });

        const doc = new Document({ sections: [{ children: docChildren }] });
        const buffer = await Packer.toBuffer(doc);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        res.setHeader("Content-Disposition", `attachment; filename="${cleanName}_captions.docx"`);
        return res.send(buffer);
      }
    } else {
      return res.status(400).json({ error: "Invalid type" });
    }

    if (fs.existsSync(targetPath)) {
      if (contentType) res.setHeader("Content-Type", contentType);
      res.download(targetPath, downloadName, (err) => {
        if (err) {
          // Check if headers have already been sent to avoid "ERR_HTTP_HEADERS_SENT"
          if (!res.headersSent) {
            res.status(500).send("Could not download file");
          }
        }
      });
    } else {
      res.status(404).json({ error: "File not generated yet" });
    }

  } catch (err) {
    console.error("Download Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * Convert "2025-02-20 02:30 PM" → SQL datetime
 */
function parseMeetingTime(input) {
  if (!input) return null;

  const [datePart, timePart] = input.split(" ");
  let [hours, minutes] = timePart.split(":");

  const isPM = input.toLowerCase().includes("pm");

  hours = parseInt(hours);
  minutes = parseInt(minutes);

  if (isPM && hours !== 12) hours += 12;
  if (!isPM && hours === 12) hours = 0;

  return `${datePart} ${hours.toString().padStart(2, "0")}:${minutes}:00`;
}

/**
 * CREATE MEETING
 */
export const createMeeting = async (req, res) => {
  try {
    const { title, description, meeting_time, participants } = req.body;
    const organizerEmail = req.user ? req.user.email : "admin";
    const companyName = req.user ? req.user.company_name : null;

    if (!companyName) {
      return res.status(400).json({ error: "Company isolation required. Please relogin." });
    }


    // Fetch Organizer Name
    // Fetch Organizer Name & ID
    let organizerName = "Admin";
    let organizerId = null;

    // Check Employees
    let nameRes = await pool.query(`SELECT employee_id, employee_name FROM employees WHERE email=$1`, [organizerEmail]);
    if (nameRes.rows.length > 0) {
      organizerName = nameRes.rows[0].employee_name;
      organizerId = nameRes.rows[0].employee_id;
    } else {
      // Check Admins
      nameRes = await pool.query(`SELECT id, name FROM admins WHERE email=$1`, [organizerEmail]);
      if (nameRes.rows.length > 0) {
        organizerName = nameRes.rows[0].name;
        organizerId = nameRes.rows[0].id;
      }
    }

    const formattedTime = parseMeetingTime(meeting_time);

    const meetingRes = await pool.query(
      `INSERT INTO meetings (title, description, meeting_time, created_by, created_at, company_name)
       VALUES ($1, $2, $3, $4, NOW(), $5) RETURNING *`,
      [title, description || null, formattedTime, organizerName, companyName]
    );
    const meeting = meetingRes.rows[0];

    // Build Unique Participants List (including Organizer)
    let allParticipantEmails = [];
    if (Array.isArray(participants)) {
      allParticipantEmails = participants.map(p => p.employee_email || p.email || p);
    }
    const uniqueEmails = [...new Set([...allParticipantEmails, organizerEmail])];

    const finalParticipantsData = [];

    const io = req.app.get("io");

    for (const email of uniqueEmails) {
      let name = null;
      let userId = null;
      let role = 'employee';


      // 1. Check Employee
      const empQ = await pool.query(
        `SELECT employee_id, employee_name FROM employees WHERE email=$1 LIMIT 1`,
        [email]
      );

      if (empQ.rows.length > 0) {
        name = empQ.rows[0].employee_name;
        userId = empQ.rows[0].employee_id;
      } else {
        // 2. Check Admin
        const adminQ = await pool.query(
          `SELECT id, name FROM admin_profiles WHERE email=$1 LIMIT 1`,
          [email]
        );
        if (adminQ.rows.length > 0) {
          name = adminQ.rows[0].name;
          userId = adminQ.rows[0].id;
          role = 'admin'; // Track role
        }
      }

      // RED DOT: Notify Participant
      if (userId) {
        await notifyUser({ userId: userId, role: role || 'employee', module: 'meetings' });
      }


      // Add to final list for Socket Payload
      finalParticipantsData.push({ email, name, employee_id: userId });

      // Insert into meeting_participants
      await pool.query(
        `INSERT INTO meeting_participants (meeting_id, employee_email, employee_name, employee_id, company_name)
         VALUES ($1,$2,$3,$4,$5)`,
        [meeting.id, email, name, userId, companyName]
      );

      // SKIP Notification/Mail if it is the Organizer
      if (email === organizerEmail) continue;

      const notif = await pool.query(
        `INSERT INTO notifications (type, title, message, created_by, created_by_name, created_at)
         VALUES ($1,$2,$3,$4,$5,NOW()) RETURNING id`,
        ["meeting", title, `You have been invited to meeting "${title}"`, organizerEmail, organizerName]
      );

      await pool.query(
        `INSERT INTO notification_targets (notification_id, employee_email, employee_name, employee_id)
         VALUES ($1,$2,$3,$4)`,
        [notif.rows[0].id, email, name, userId]
      );

      sendMail(
        email,
        `Meeting Invitation: ${title}`,
        `<h3>Meeting: ${title}</h3><p>${description || ""}</p><p>When: ${formattedTime}</p>`,
        `Meeting: ${title}\n${description || ""}\nWhen: ${formattedTime}`
      );

      if (io) {
        const payload = {
          title,
          message: `Invited to meeting "${title}"`,
          type: "meeting",
          created_at: new Date(),
          created_by_name: organizerName
        };

        if (userId)
          io.to(`emp_id_${userId}`).emit("message:new", payload);

        io.to(`emp_email_${email}`).emit("message:new", payload);
      }
    }

    // Real-time Dashboard Update
    if (io) {
      // 1. Emit Global Update (Broad)
      io.emit("dashboard-update", { type: "meeting_created" });

      // 2. Emit Specific Meeting Event (With Full Participants)
      io.emit("meeting:created", {
        id: meeting.id,
        code: encodeMeetingId(meeting.id), // Send Encrypted Code
        title: meeting.title,
        created_by: organizerName,
        start_time: formattedTime,
        participants: finalParticipantsData
      });
    }

    res.json({
      message: "Meeting created",
      meeting: { ...meeting, code: encodeMeetingId(meeting.id) }
    });
  } catch (err) {
    console.error("Create Meeting Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * GET ALL MEETINGS
 */
export const getAllMeetings = async (req, res) => {
  try {
    const userEmail = req.user.email;
    const companyName = req.user.company_name;

    const query = `
      SELECT 
        m.*,
        COALESCE(
          json_agg(
            json_build_object(
              'email', mp.employee_email,
              'name', mp.employee_name,
              'employee_id', mp.employee_id
            )
          ) FILTER (WHERE mp.employee_email IS NOT NULL),
        '[]') AS participants
      FROM meetings m
      JOIN meeting_participants mp_filter ON m.id = mp_filter.meeting_id
      LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
      WHERE mp_filter.employee_email = $1 AND m.company_name = $2
      AND m.meeting_time > NOW() - INTERVAL '7 days 1 hour'
      GROUP BY m.id
      ORDER BY m.meeting_time DESC;
    `;

    const result = await pool.query(query, [userEmail, companyName]);


    res.json({
      message: "Meetings fetched successfully",
      meetings: result.rows.map(m => ({
        ...m,
        code: encodeMeetingId(m.id)
      })),
    });
  } catch (err) {
    console.error("Get All Meetings Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * GET MEETING BY ID
 */
export const getMeetingById = async (req, res) => {
  try {
    let { id } = req.params;

    // Decode ID if it's an encrypted string
    if (id && isNaN(id)) {
      const decoded = decodeMeetingId(id);
      if (decoded) id = decoded;
    }

    const query = `
      SELECT 
        m.*,
        COALESCE(
          json_agg(
            json_build_object(
              'email', mp.employee_email,
              'name', mp.employee_name,
              'employee_id', mp.employee_id
            )
          ) FILTER (WHERE mp.employee_email IS NOT NULL),
          '[]'
        ) AS participants
      FROM meetings m
      LEFT JOIN meeting_participants mp ON mp.meeting_id = m.id
      WHERE m.id = $1 AND m.company_name = $2
      GROUP BY m.id
    `;

    const result = await pool.query(query, [id, req.user.company_name]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Meeting not found" });
    }

    res.json({
      message: "Meeting fetched successfully",
      meeting: {
        ...result.rows[0],
        code: encodeMeetingId(result.rows[0].id)
      },
    });
  } catch (err) {
    console.error("Get Meeting By ID Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * GET MEETING USERS (Grouped by Admin/Employee)
 */
export const getMeetingUsers = async (req, res) => {
  try {
    const { company_name } = req.user;
    if (!company_name) return res.json({ admins: [], employees: [] });

    // Fetch Admins with Photo
    const adminsQ = await pool.query(`
      SELECT a.id, a.name, a.email, ap.photo 
      FROM admins a
      LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
      WHERE a.company_name = $1 
      ORDER BY a.name ASC
    `, [company_name]);

    // Fetch Employees with Photo (exclude admin role)
    const employeesQ = await pool.query(`
      SELECT e.employee_id as id, e.employee_name as name, e.email, e.role, ep.photo
      FROM employees e
      LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
      WHERE e.company_name = $1 AND e.role != 'admin' 
      ORDER BY e.employee_name ASC
    `, [company_name]);

    res.json({
      admins: adminsQ.rows,
      employees: employeesQ.rows
    });
  } catch (err) {
    console.error("Get Meeting Users Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

