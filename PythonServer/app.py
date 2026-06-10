import os
import sys

# Configure FFmpeg path using imageio-ffmpeg
try:
    import imageio_ffmpeg
    ffmpeg_path = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_path)
    # Add to PATH so subprocess calls (like in ffmpeg-python or whisper) can find it
    os.environ["PATH"] += os.pathsep + ffmpeg_dir
    print(f"[OK] FFmpeg configured via imageio-ffmpeg: {ffmpeg_path}")
except ImportError:
    print("[WARN] imageio-ffmpeg not found. Ensure FFmpeg is installed in system PATH.")

# --- SUMMARIZER INTEGRATION ---
try:
    current_dir = os.path.dirname(os.path.abspath(__file__))
    summarizer_path = os.path.join(current_dir, '..', 'summarizer')
    if summarizer_path not in sys.path:
        sys.path.append(summarizer_path)
    from summarizer import summarize_with_openai, summarize_with_local_fallback, save_summary
    print("[OK] Summarizer module loaded successfully.")
except ImportError as e:
    print(f"[WARN] Could not load summarizer module: {e}")
    summarize_with_openai, summarize_with_local_fallback, save_summary = None, None, None

import base64
import tempfile
import pickle
import threading
import time
import traceback
from datetime import datetime
from collections import defaultdict

import numpy as np
import ffmpeg
import librosa

from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename
from sklearn.neighbors import KNeighborsClassifier
from flask_socketio import SocketIO, emit
from flask_cors import CORS
from deep_translator import GoogleTranslator
import subprocess

# ================= API Setup with Local Fallback =================
import os
import tempfile
import soundfile as sf
import torch
from openai import OpenAI
from dotenv import load_dotenv
load_dotenv()

# OpenAI Setup
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY and "your-openai" not in OPENAI_API_KEY else None

# Local Fallback Setup
from faster_whisper import WhisperModel
print("[INFO] Pre-loading Local Fallback Model (Faster-Whisper small.en)...")
device = "cuda" if torch.cuda.is_available() else "cpu"
compute_type = "float16" if device == "cuda" else "int8"
try:
    local_whisper_fallback = WhisperModel("small.en", device=device, compute_type=compute_type)
    print(f"[OK] Fallback model loaded on {device}. Ready to catch any API failures!")
except Exception as e:
    print(f"[WARN] Fallback model failed to load: {e}")
    local_whisper_fallback = None

diarization_pipeline = None
# ================= Translator (always → English) =================
try:
    translator = GoogleTranslator(source="auto", target="en")
    USE_TRANSLATION = True
    print("[OK] Translation enabled: deep-translator -> English")
except Exception as e:
    print("[ERR] deep-translator not available:", e)
    translator = None
    USE_TRANSLATION = False

# ================= Flask / SocketIO setup =================
app = Flask(__name__, static_folder="static", template_folder="templates")
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB limit (reduced from 5GB)
CORS(app) # Enable CORS for all routes
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# ================= Speaker recognition data =================
# Persistence file
SPEAKER_DB_FILE = "speakers_db.pkl"

speaker_features = []   # list of MFCC vectors
speaker_names = []      # matching speaker names
knn_model = None
N_MFCC = 13

# ================= Live meeting buffering (NEW) =================
SR = 16000
SILENCE_THRESHOLD = 0.01       # energy threshold
MAX_SILENT_SECONDS = 1.2       # silence to end utterance
MIN_UTTERANCE_SECONDS = 0.8    # minimum utterance length
MAX_CONTINUOUS_SECONDS = 8.0  # Force finalize after 8s to prevent memory/lock freeze

# Per-speaker audio buffer (float32 16kHz mono)
speaker_buffers = defaultdict(lambda: np.zeros(0, dtype=np.float32))
# Track the last time we emitted a partial transcript to avoid spamming
last_partial_emit_time = defaultdict(float)
# Track the text we've already "finalized" via partials to avoid duplication if needed
# Actually, for Whisper, we'll just re-transcribe the current unfinalized buffer.
last_voice_time = {}
# Thread lock for transcription
transcribe_lock = threading.Lock()

# ================= SESSION MANAGEMENT for Node Integration =================
ACTIVE_SESSIONS = {}  # sessionId -> session_data
SESSION_TIMEOUT_SECONDS = 4 * 3600  # 4 Hours timeout

def cleanup_stale_sessions():
    """Background thread to remove sessions that have been abandoned to prevent memory leaks."""
    while True:
        try:
            now = datetime.now()
            stale_keys = []
            for sid, session in ACTIVE_SESSIONS.items():
                start_time = datetime.fromisoformat(session["startTime"])
                if (now - start_time).total_seconds() > SESSION_TIMEOUT_SECONDS:
                    stale_keys.append(sid)
            
            for sid in stale_keys:
                print(f"[Cleanup] Removing stale session: {sid}")
                ACTIVE_SESSIONS.pop(sid, None)
        except Exception as e:
            print(f"[Cleanup Error] {e}")
        time.sleep(3600)  # Run cleanup routine every hour

cleanup_thread = threading.Thread(target=cleanup_stale_sessions, daemon=True)
cleanup_thread.start()


# ================= Helper functions =================
def load_speakers():
    global speaker_features, speaker_names, knn_model
    if os.path.exists(SPEAKER_DB_FILE):
        try:
            with open(SPEAKER_DB_FILE, 'rb') as f:
                data = pickle.load(f)
                speaker_features = data.get('features', [])
                speaker_names = data.get('names', [])
                print(f"[INFO] Loaded {len(speaker_names)} speakers from disk.")
                retrain_knn()
        except Exception as e:
            print(f"[ERR] Failed to load speakers: {e}")

def save_speakers():
    global speaker_features, speaker_names
    try:
        with open(SPEAKER_DB_FILE, 'wb') as f:
            pickle.dump({'features': speaker_features, 'names': speaker_names}, f)
        print("[INFO] Speakers saved to disk.")
    except Exception as e:
        print(f"[ERR] Failed to save speakers: {e}")

def decode_audio_bytes(webm_bytes, target_sr=16000):
    """
    Decode WebM/Opus (etc.) bytes -> mono float32 PCM at target_sr using ffmpeg.
    Used for enrollment and (fallback) old-style meeting chunks.
    """
    try:
        process = (
            ffmpeg
            .input('pipe:0')
            .output(
                'pipe:1',
                format='s16le',
                acodec='pcm_s16le',
                ac=1,
                ar=target_sr
            )
            .run_async(pipe_stdin=True, pipe_stdout=True, pipe_stderr=True, cmd=ffmpeg_path)
        )
        out, err = process.communicate(input=webm_bytes)
        if process.returncode != 0:
            raise RuntimeError(err.decode(errors="ignore"))
        audio = np.frombuffer(out, np.int16).astype(np.float32) / 32768.0
        return audio, target_sr
    except Exception as e:
        print("⚠ decode_audio_bytes failed:", e)
        return None, None


def pcm16_to_float32(raw_bytes):
    """
    Convert PCM16 mono bytes to float32 in [-1, 1].
    Used for *live* meeting chunks when main.js sends ArrayBuffer.
    """
    try:
        a = np.frombuffer(raw_bytes, dtype=np.int16)
        if a.size == 0:
            return np.zeros(0, dtype=np.float32)
        return a.astype(np.float32) / 32768.0
    except Exception as e:
        print("⚠ pcm16_to_float32 failed:", e)
        return np.zeros(0, dtype=np.float32)


def extract_mfcc_from_array(y, sr, n_mfcc=N_MFCC):
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=n_mfcc)
    return np.mean(mfcc, axis=1)


def retrain_knn():
    global knn_model, speaker_features, speaker_names
    if not speaker_features:
        knn_model = None
        return
    X = np.stack(speaker_features, axis=0)
    y = np.array(speaker_names)
    knn_model = KNeighborsClassifier(n_neighbors=1)
    knn_model.fit(X, y)
    print(f"[INFO] KNN trained with {len(speaker_features)} enrolled speakers.")


def now_hhmm():
    return datetime.now().strftime("%H:%M")


def predict_speaker(audio_f32):
    """
    Predict speaker label from float32 audio (16kHz).
    """
    if knn_model is None:
        return "Unknown"
    try:
        feat = extract_mfcc_from_array(audio_f32, SR)
        return knn_model.predict([feat])[0]
    except Exception as e:
        print("Speaker prediction error:", e)
        return "Unknown"


def finalize_utterance(speaker):
    """
    Called when enough silence detected after speech for a speaker:
    - Take buffer
    - Run Whisper
    - Detect language
    - Translate to English
    - Emit subtitle line
    """
    global speaker_buffers, whisper_model, translator

    utter_audio = speaker_buffers[speaker]
    # Clear buffer for next utterance
    speaker_buffers[speaker] = np.zeros(0, dtype=np.float32)
    # Also reset the partial timer to ensure the next segment starts partials immediately
    last_partial_emit_time[speaker] = 0.0

    if utter_audio.size == 0:
        return

    duration = utter_audio.shape[0] / SR
    if duration < MIN_UTTERANCE_SECONDS:
        # too short, skip
        return

    if whisper_model is None:
        return

    try:
        full_text = ""
        lang = "unk"
        success = False
        
        # 1. TRY OPENAI API
        if openai_client:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_audio:
                sf.write(tmp_audio.name, utter_audio, SR)
                tmp_path = tmp_audio.name
            try:
                with open(tmp_path, "rb") as f_audio:
                    transcript = openai_client.audio.transcriptions.create(
                        model="whisper-1", 
                        file=f_audio,
                        response_format="verbose_json"
                    )
                full_text = transcript.text.strip()
                lang = getattr(transcript, 'language', "en")
                success = True
            except Exception as e:
                print(f"[WARN] OpenAI Transcription failed: {e}. Switching to Local Fallback...")
            finally:
                os.remove(tmp_path)
                
        # 2. LOCAL FALLBACK (Faster-Whisper)
        if not success and local_whisper_fallback:
            with transcribe_lock:
                # print("[INFO] Running local transcription fallback...") # Optional log
                segments, info = local_whisper_fallback.transcribe(utter_audio, beam_size=5)
                full_text = "".join([segment.text for segment in segments]).strip()
                lang = info.language or "unk"
        elif not success:
            print("[ERR] Both API and Local Fallback transcription failed.")
            return


        print(f"[INFO] [{speaker}] Detected language: {lang}")
        print(f"[TRANSCRIPT] [{speaker}] Utterance transcript: {full_text}")
    except Exception as e:
        print("Whisper transcribe error:", e)
        return

    if not full_text:
        return

    translated = full_text
    if USE_TRANSLATION and translator is not None and lang != "en":
        try:
            translated = translator.translate(full_text)
        except Exception as e:
            print("Translation error:", e)
            translated = full_text

    t = now_hhmm()
    msg = f"[{t}] {speaker} ({lang}) -> {translated}"
    print("[FINAL]:", msg)

    socketio.emit("receive-caption", {
        "text": translated,
        "participantName": speaker,
        "participantId": f"python-{speaker}",
        "isFinal": True
    })

    socketio.emit("transcript_line", {
        "message": msg,
        "speaker": speaker,
        "timestamp": t,
        "language": lang,
        "translated": translated,
        "isFinal": True
    })


# ================= Routes =================
@app.route("/")
def index():
    return "Backend Running"


@app.route("/enroll", methods=["POST"])
def enroll():
    """
    Enroll a speaker from uploaded audio (webm or wav).
    """
    global speaker_features, speaker_names

    name = request.form.get("name", "").strip()
    file = request.files.get("file")

    if not name or file is None:
        return jsonify({"error": "missing input"}), 400

    audio_bytes = file.read()
    y, sr = decode_audio_bytes(audio_bytes)
    if y is None or y.size == 0:
        return jsonify({"error": "failed to decode audio"}), 400

    try:
        feat = extract_mfcc_from_array(y, sr)
        speaker_features.append(feat)
        speaker_names.append(name)
        retrain_knn()
        save_speakers() # Save to disk
        return jsonify({"status": "ok", "name": name, "timestamp": now_hhmm()})
    except Exception as e:
        print("Enroll error:", e)
        return jsonify({"error": "enroll error"}), 500


@app.route("/speakers", methods=["GET"])
def speakers():
    data = []
    for i, n in enumerate(speaker_names):
        data.append({"id": i, "name": n, "enrolledAt": now_hhmm()})
    return jsonify(data)

@app.route("/transcribe", methods=["POST"])
def transcribe_file():
    """
    Transcribe a file with offline Diarization (Clustering) using participant list.
    """
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files['file']
    participants_json = request.form.get("participants", "[]") # Expect ["Sathish", "Sarojini"]
    
    import json
    try:
        participant_list = json.loads(participants_json)
    except:
        participant_list = []
        
    # Ensure participant list has unique entries and no empty strings
    participant_list = [p for p in participant_list if p]
    
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400

    tmp_path = None
    wav_path = None
    
    try:
        suffix = os.path.splitext(file.filename)[1]
        if not suffix: suffix = ".tmp"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            file.save(tmp.name)
            tmp_path = tmp.name
        
        if whisper_model is None:
             print("[ERR] Whisper model not loaded.")
             return jsonify({
                 "transcript": "**Minutes of Meeting**\n\nError: Transcription service unavailable.",
                 "duration": "00:00:00"
             })

        print(f"[INFO] Processing file: {tmp_path} | Participants: {participant_list}")

        # --- 1. AUDIO EXTRACTION ---
        wav_path = tmp_path + ".wav"
        try:
            cmd = [
                ffmpeg_path, "-y", "-i", tmp_path,
                "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
                wav_path
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            
            y, _ = librosa.load(wav_path, sr=16000)
        except Exception as e:
            print(f"[ERR] Audio extraction failed: {e}")
            return jsonify({
                "transcript": "**Minutes of Meeting**\n\nError: Could not process audio.",
                "duration": "00:00:00"
            })
        
        # --- 2. DURATION CALCULATION ---
        duration_sec = librosa.get_duration(y=y, sr=16000)
        dh, dr = divmod(int(duration_sec), 3600)
        dm, ds = divmod(dr, 60)
        final_duration_str = f"{dh:02d}:{dm:02d}:{ds:02d}"

        if len(y) == 0:
             return jsonify({"transcript": "**Minutes of Meeting**\n\n(No audio data)", "duration": "00:00:00"})
             
        rms = np.sqrt(np.mean(y**2))
        if rms < 0.001:
             return jsonify({"transcript": "**Minutes of Meeting**\n\n(Recording was silent)", "duration": final_duration_str})
            
        # --- 3. FASTER-WHISPER & PYANNOTE DIARIZATION ---
        print("[INFO] Starting meeting transcription process...")
        aligned_lines = []
        success = False
        
        # 1. TRY OPENAI API
        # if openai_client:
        #     try:
        #         with open(wav_path, "rb") as f_audio:
        #              transcript = openai_client.audio.transcriptions.create(
        #                  model="whisper-1",
        #                  file=f_audio,
        #                  response_format="verbose_json",
        #                  timestamp_granularities=["segment"]
        #              )
        #         for seg in getattr(transcript, 'segments', []):
        #              ts = time.strftime('%H:%M:%S', time.gmtime(seg['start']))
        #              spk_name = participant_list[0] if participant_list else "Speaker"
        #              aligned_lines.append({"speaker": spk_name, "text": seg['text'], "start": ts})
        #         success = True
        #         print("[OK] OpenAI Transcription completed.")
        #     except Exception as e:
        #         print(f"[WARN] OpenAI offline transcription failed: {e}. Engaging Local Fallback...")
                
        # 2. LOCAL FALLBACK (Faster-Whisper)
        if not success and local_whisper_fallback:
            print("[INFO] Transcribing with local Faster-Whisper fallback...")
            segments, info = local_whisper_fallback.transcribe(wav_path, beam_size=5, word_timestamps=True)
            for seg in segments:
                ts = time.strftime('%H:%M:%S', time.gmtime(seg.start))
                spk_name = participant_list[0] if participant_list else "Speaker"
                aligned_lines.append({"speaker": spk_name, "text": seg.text, "start": ts})
        elif not success:
            print("[ERR] Both active internet API and local models failed!")

        output_lines = ["**Minutes of Meeting**\n"]
        for a in aligned_lines:
            output_lines.append(f"{a['speaker']}:")
            output_lines.append(f"{a['text'].strip()}")
            output_lines.append(f"{a['start']}\n")
            
        final_text = "\n".join(output_lines)

        # --- 6. SUMMARIZATION ---
        summary_text = None
        summary_file = None
        if summarize_with_openai:
            print("[INFO] Generating summary...")
            try:
                summary_text = summarize_with_openai(final_text)
                if not summary_text and summarize_with_local_fallback:
                    summary_text = summarize_with_local_fallback(final_text)
                
                if summary_text and save_summary:
                    summary_file = save_summary(summary_text, final_text)
            except Exception as e:
                print(f"[ERR] Summarization failed: {e}")
        
        return jsonify({
            "transcript": final_text,
            "duration": final_duration_str,
            "summary_text": summary_text,
            "summary_file_path": summary_file
        })

    except Exception as e:
        print("Transcribe CRITICAL error:", e)
        return jsonify({
            "transcript": f"**Minutes of Meeting**\n\nError processing recording: {str(e)}",
            "duration": "00:00:00"
        })
    finally:
        for p in [tmp_path, wav_path]:
            if p and os.path.exists(p):
                try: os.remove(p)
                except: pass




@app.route("/transcribe-multi", methods=["POST"])
def transcribe_multi():
    print("[INFO] /transcribe-multi called")
    file_paths_json = request.form.get("file_paths", "[]")
    participants_json = request.form.get("participants", "[]")
    
    import json
    try:
        file_paths = json.loads(file_paths_json)
        participant_list = json.loads(participants_json)
    except:
        return jsonify({"error": "Invalid JSON"}), 400
        
    if not file_paths:
        return jsonify({"error": "No files provided"}), 400
        
    print(f"[INFO] Processing {len(file_paths)} files. Participants: {participant_list}")
    
    final_path = file_paths[0]
    merged_path = None
    
    # --- MERGE IF MULTIPLE ---
    if len(file_paths) > 1:
        try:
            # Create concat list file
            with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix=".txt") as list_file:
                for p in file_paths:
                    # FFmpeg concat requires escaped paths
                    safe_path = p.replace("\\", "/").replace("'", "'\\''")
                    list_file.write(f"file '{safe_path}'\n")
                list_path = list_file.name
                
            # Define output path
            base_dir = os.path.dirname(final_path)
            base_name = os.path.splitext(os.path.basename(final_path))[0]
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            merged_path = os.path.join(base_dir, f"{base_name}_merged_{timestamp}.mp4")
            
            print(f"[INFO] Merging to {merged_path}...")
            
            cmd = [
                ffmpeg_path, "-f", "concat", "-safe", "0", "-i", list_path,
                "-c:v", "libx264", "-preset", "fast", "-c:a", "aac", 
                "-y", merged_path
            ]
            
            subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            final_path = merged_path
            try: os.remove(list_path)
            except: pass
            
        except Exception as e:
            print(f"[ERR] Merge failed: {e}")
            return jsonify({"error": f"Merge failed: {str(e)}"}), 500

    # --- TRANSCRIBE ---
    wav_path = final_path + ".wav"
    try:
        # 1. AUDIO EXTRACTION
        cmd = [
            ffmpeg_path, "-y", "-i", final_path,
            "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
            wav_path
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        
        y, _ = librosa.load(wav_path, sr=16000)
        
        # 2. DURATION
        duration_sec = librosa.get_duration(y=y, sr=16000)
        dh, dr = divmod(int(duration_sec), 3600)
        dm, ds = divmod(dr, 60)
        final_duration_str = f"{dh:02d}:{dm:02d}:{ds:02d}"
        
        if len(y) == 0:
             return jsonify({
                 "transcript": "**Minutes of Meeting**\n\n(No audio data)", 
                 "duration": "00:00:00", 
                 "merged_file_path": merged_path
             })
             
        # 3. FASTER-WHISPER & PYANNOTE DIARIZATION
        print("[INFO] Starting meeting transcription process...")
        aligned_lines = []
        success = False
        
        # 1. TRY OPENAI API
        if openai_client:
            try:
                with open(wav_path, "rb") as f_audio:
                     transcript = openai_client.audio.transcriptions.create(
                         model="whisper-1",
                         file=f_audio,
                         response_format="verbose_json",
                         timestamp_granularities=["segment"]
                     )
                for seg in getattr(transcript, 'segments', []):
                     ts = time.strftime('%H:%M:%S', time.gmtime(seg['start']))
                     spk_name = participant_list[0] if participant_list else "Speaker"
                     aligned_lines.append({"speaker": spk_name, "text": seg['text'], "start": ts})
                success = True
                print("[OK] OpenAI Transcription completed.")
            except Exception as e:
                print(f"[WARN] OpenAI offline transcription failed: {e}. Engaging Local Fallback...")
                
        # 2. LOCAL FALLBACK (Faster-Whisper)
        if not success and local_whisper_fallback:
            print("[INFO] Transcribing with local Faster-Whisper fallback...")
            segments, info = local_whisper_fallback.transcribe(wav_path, beam_size=5, word_timestamps=True)
            for seg in segments:
                ts = time.strftime('%H:%M:%S', time.gmtime(seg.start))
                spk_name = participant_list[0] if participant_list else "Speaker"
                aligned_lines.append({"speaker": spk_name, "text": seg.text, "start": ts})
        elif not success:
            print("[ERR] Both active internet API and local models failed!")

        output_lines = ["**Minutes of Meeting**\n"]
        for a in aligned_lines:
            output_lines.append(f"{a['speaker']}:")
            output_lines.append(f"{a['text'].strip()}")
            output_lines.append(f"{a['start']}\n")
            
        final_text = "\n".join(output_lines)

        # --- 6. SUMMARIZATION ---
        summary_text = None
        summary_file = None
        if summarize_with_openai:
            print("[INFO] Generating summary (Multi)...")
            try:
                summary_text = summarize_with_openai(final_text)
                if not summary_text and summarize_with_local_fallback:
                    summary_text = summarize_with_local_fallback(final_text)
                
                if summary_text and save_summary:
                    summary_file = save_summary(summary_text, final_text)
            except Exception as e:
                print(f"[ERR] Summarization failed (Multi): {e}")

        return jsonify({
            "transcript": final_text,
            "duration": final_duration_str,
            "merged_file_path": merged_path,
            "summary_text": summary_text,
            "summary_file_path": summary_file
        })

    except Exception as e:
        print("Transcribe Multi Error:", e)
        return jsonify({"error": str(e)}), 500
    finally:
        if wav_path and os.path.exists(wav_path):
             try: os.remove(wav_path)
             except: pass


# ============= REAL-TIME SESSION ENDPOINTS =============

@app.route("/api/session/start", methods=["POST"])
def start_session():
    """Initialize a new real-time meeting session."""
    try:
        data = request.get_json(silent=True) or {}
        sessionId = data.get("sessionId")
        meetingId = data.get("meetingId")
        title = data.get("title", "Untitled Meeting")
        participants = data.get("participants", [])

        if not sessionId:
            return jsonify({"error": "sessionId is required"}), 400

        ACTIVE_SESSIONS[sessionId] = {
            "sessionId": sessionId,
            "meetingId": meetingId,
            "title": title,
            "participants": participants,
            "transcripts": [],
            "startTime": datetime.now().isoformat(),
            "status": "active"
        }

        print(f"[Session] Started: {sessionId} | Meeting: {title}")
        return jsonify({"status": "ok", "sessionId": sessionId})

    except Exception as e:
        print("[Session Error]")
        traceback.print_exc()
        return jsonify({"error": "Internal Server Error"}), 500


@app.route("/api/session/transcript", methods=["POST"])
def add_transcript_to_session():
    """Add a transcript line to an active session."""
    try:
        data = request.get_json(silent=True) or {}
        sessionId = data.get("sessionId")
        
        if sessionId not in ACTIVE_SESSIONS:
            return jsonify({"error": "Session not found"}), 404

        session = ACTIVE_SESSIONS[sessionId]
        transcript_data = {
            "timestamp": data.get("timestamp"),
            "speaker": data.get("speaker", "Unknown"),
            "text": data.get("text", ""),
            "language": data.get("language", "en"),
            "translated": data.get("translated")
        }

        session["transcripts"].append(transcript_data)
        
        print(f"[Transcript] [{session['title']}] {transcript_data['speaker']}: {transcript_data['text'][:50]}...")

        return jsonify({"status": "ok", "lines": len(session["transcripts"])})

    except Exception as e:
        print("[Transcript Error]")
        traceback.print_exc()
        return jsonify({"error": "Internal Server Error"}), 500


@app.route("/api/session/<sessionId>/end", methods=["POST"])
def end_session(sessionId):
    """End a session and return final transcript."""
    try:
        if sessionId not in ACTIVE_SESSIONS:
            return jsonify({"error": "Session not found"}), 404

        session = ACTIVE_SESSIONS.pop(sessionId)
        session["status"] = "completed"
        session["endTime"] = datetime.now().isoformat()

        formatted = format_complete_transcript(session)

        print(f"[Session] Completed: {sessionId} | Lines: {len(session['transcripts'])}")

        return jsonify({
            "status": "ok",
            "sessionId": sessionId,
            "transcript": formatted,
            "lineCount": len(session["transcripts"]),
            "duration": calculate_duration(session.get("startTime"), session.get("endTime"))
        })

    except Exception as e:
        print("[Session End Error]")
        traceback.print_exc()
        return jsonify({"error": "Internal Server Error"}), 500


@app.route("/api/session/<sessionId>", methods=["GET"])
def get_session(sessionId):
    """Get current session status."""
    try:
        if sessionId not in ACTIVE_SESSIONS:
            return jsonify({"error": "Session not found"}), 404

        session = ACTIVE_SESSIONS[sessionId]
        return jsonify({
            "sessionId": sessionId,
            "title": session["title"],
            "participants": session["participants"],
            "transcripts": session["transcripts"],
            "lineCount": len(session["transcripts"])
        })

    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": "Internal Server Error"}), 500

def format_complete_transcript(session):
    lines = []
    lines.append("═" * 60)
    lines.append("MEETING TRANSCRIPT REPORT".center(60))
    lines.append("═" * 60)
    lines.append("")
    lines.append(f"Meeting: {session.get('title', 'Unknown')}")
    lines.append(f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"Participants: {', '.join(session.get('participants', []))}")
    lines.append("")
    lines.append("─" * 60)
    lines.append("")

    for t in session.get("transcripts", []):
        lines.append(f"[{t.get('timestamp')}] {t.get('speaker')}:")
        lines.append(f"{t.get('text')}")
        if t.get("language") and t.get("language") != "en":
            lines.append(f"(Original: {t.get('language').upper()})")
        lines.append("")

    lines.append("═" * 60)
    return "\n".join(lines)


def calculate_duration(start_iso, end_iso):
    try:
        if not start_iso or not end_iso:
            return "00:00:00"
        start = datetime.fromisoformat(start_iso)
        end = datetime.fromisoformat(end_iso)
        delta = (end - start).total_seconds()
        if delta < 0: delta = 0 
        h, r = divmod(int(delta), 3600)
        m, s = divmod(r, 60)
        return f"{h:02d}:{m:02d}:{s:02d}"
    except (ValueError, TypeError):
        return "00:00:00"


# ================= Transcript Refiner Integration =================
try:
    from transcript_refiner import get_refiner
    print("[OK] transcript_refiner module loaded.")
except ImportError as e:
    get_refiner = None
    print(f"[WARN] transcript_refiner not available: {e}")

@app.route("/api/refine-transcript", methods=["POST"])
def refine_transcript():
    """
    Align and refine Vosk + Whisper transcripts into clean, timestamped captions.

    POST body (JSON):
    {
        "vosk_chunks": [
            { "start": "00:00:05", "end": "00:00:09", "text": "um hello how are", "speaker": "Alice" },
            ...
        ],
        "whisper_chunks": [
            { "start": 5.1, "end": 9.3, "text": "Hello, how are you?", "speaker": "Alice" },
            ...
        ],
        "speaker": "Alice"   // optional global override
    }

    Response (JSON):
    {
        "captions":   [ { "timestamp", "text", "speaker", "source" }, ... ],
        "formatted":  "<multiline readable string>",
        "paragraphs": [ "<paragraph 1>", "<paragraph 2>", ... ]
    }
    """
    import json

    if get_refiner is None:
        return jsonify({"error": "transcript_refiner module not available"}), 503

    try:
        data = request.get_json(silent=True) or {}
        vosk_chunks    = data.get("vosk_chunks", [])
        whisper_chunks = data.get("whisper_chunks", [])
        speaker        = data.get("speaker", None)

        if not isinstance(vosk_chunks, list) or not isinstance(whisper_chunks, list):
            return jsonify({"error": "vosk_chunks and whisper_chunks must be arrays"}), 400

        refiner = get_refiner()
        result  = refiner.refine(vosk_chunks, whisper_chunks, speaker_label=speaker)

        print(f"[Refiner] Refined {len(vosk_chunks)} Vosk + {len(whisper_chunks)} Whisper → {len(result['captions'])} captions")
        return jsonify(result)

    except Exception as e:
        print(f"[Refiner Error] {e}")
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# ================= Socket.IO =================
@socketio.on("connect")
def handle_connect():
    print("Client connected")
    emit("server_ready", {"backend": "whisper"})

# Load speakers on startup
load_speakers()

@socketio.on("start_meeting")
def handle_start_meeting():
    """
    Reset per-speaker buffers and VAD state when a new meeting starts.
    """
    global speaker_buffers, last_voice_time
    speaker_buffers.clear()
    last_voice_time.clear()
    print("[INFO] Meeting started, buffers and VAD state cleared.")
    emit("meeting_started", {"ok": True})


@socketio.on("audio_chunk")
def handle_audio_chunk(data):
    """
    NEW LIVE PIPELINE:

    For each chunk:
      - decode to float32 16kHz mono (PCM16 or fallback webm)
      - simple VAD on the chunk
      - predict speaker
      - append to speaker buffer
      - if silence long enough + buffer long enough → finalize_utterance(speaker)
    """
    global speaker_buffers, last_voice_time

    try:
        raw = data.get("chunk")
        if raw is None:
            return

        audio_f32 = None

        # Case 1: New client sending PCM16 ArrayBuffer → bytes
        if isinstance(raw, (bytes, bytearray)):
            audio_f32 = pcm16_to_float32(raw)
            sr = SR

        # Case 2: Old client sending data:audio/webm;base64,...
        elif isinstance(raw, str) and raw.startswith("data:audio/webm"):
            b64 = raw.split(",", 1)[-1]
            webm_bytes = base64.b64decode(b64)
            audio_f32, sr = decode_audio_bytes(webm_bytes, target_sr=SR)

        else:
            print("⚠ Unknown chunk format, skipping.")
            return

        if audio_f32 is None or audio_f32.size == 0:
            print("⚠ Empty audio after decode, skipping.")
            return

        # Simple silence detection
        max_abs = float(np.max(np.abs(audio_f32)))
        if max_abs < SILENCE_THRESHOLD:
            # chunk is mostly silence
            # check if any active speaker has finished utterance
            # but we need a speaker label. Use last_voice_time keys.
            now = datetime.now()
            for spk in list(last_voice_time.keys()):
                elapsed = (now - last_voice_time[spk]).total_seconds()
                buf_dur = speaker_buffers[spk].shape[0] / SR
                if elapsed > MAX_SILENT_SECONDS and buf_dur > MIN_UTTERANCE_SECONDS:
                    threading.Thread(target=finalize_utterance, args=(spk,)).start()
            return

        # Normalize
        if max_abs > 0:
            audio_f32 = audio_f32 / max_abs

        # -------- Speaker Identification --------
        # Use exact name sent from the frontend if available to avoid AI guess errors
        frontend_speaker = data.get("participantName")
        speaker = frontend_speaker if frontend_speaker else predict_speaker(audio_f32)

        # -------- Update buffer + VAD state --------
        if speaker not in last_voice_time:
            last_voice_time[speaker] = datetime.now()

        # Append
        speaker_buffers[speaker] = np.concatenate([speaker_buffers[speaker], audio_f32])

        now_ts = time.time()
        last_voice_time[speaker] = datetime.now()  # just saw voice for this speaker

        # -------- Partial Streaming (Real-time) --------
        # [NO DELAY FIX] Every ~0.4 seconds of audio, try to run a partial transcription
        buf_len = speaker_buffers[speaker].shape[0] / SR
        
        if buf_len > MAX_CONTINUOUS_SECONDS:
            threading.Thread(target=finalize_utterance, args=(speaker,)).start()
            return

        # Only transcribe if we haven't in the last 0.4s AND we have at least some audio
        if (now_ts - last_partial_emit_time[speaker]) > 0.4 and buf_len > 0.3:
            last_partial_emit_time[speaker] = now_ts
            
            # Run transcription in a separate thread to avoid blocking the socket
            def transcribe_partial(spk, audio):
                # Use non-blocking acquire to prevent thread traffic jam!
                if not transcribe_lock.acquire(blocking=False):
                    return # Skip this partial if model is still busy with the previous one
                
                try:
                    # For partials, use local whisper (Faster-Whisper) for speed
                    if local_whisper_fallback:
                        # Use beam_size=1 and no vad_filter for maximum speed in partials
                        segments, _ = local_whisper_fallback.transcribe(audio, beam_size=1, vad_filter=False)
                        text = "".join([s.text for s in segments]).strip()
                        if text:
                            socketio.emit("receive-caption", {
                                "text": text,
                                "participantName": spk,
                                "participantId": f"python-{spk}",
                                "isFinal": False
                            })
                            
                            # [SMART SEGMENTATION] If sentence seems complete, finalize it to keep buffer clean
                            if len(text) > 20 and text[-1] in ".!?":
                                # Use socketio.start_background_task or similar to call finalize without recursion
                                # Adding punctuation finalize might be too aggressive if speaker continues.
                                pass
                except Exception as e:
                    print(f"[Partial Error] {e}")
                finally:
                    transcribe_lock.release()

            threading.Thread(target=transcribe_partial, args=(speaker, speaker_buffers[speaker].copy())).start()

    except Exception as e:
        print("🔥 audio_chunk error:", e)


@socketio.on("disconnect")
def handle_disconnect():
    print("Client disconnected")


# ── Google Meet-Style Caption Socket Events ───────────────────────────────────
try:
    from transcript_refiner import get_caption_manager as _get_gm_mgr
    _gm_captions_ready = True
    print("[OK] GoogleMeetCaptionManager socket events ready.")
except ImportError as _e:
    _gm_captions_ready = False
    print(f"[WARN] GoogleMeetCaptionManager not available: {_e}")


@socketio.on("gm_partial")
def handle_gm_partial(data):
    """
    Receive a real-time partial transcript from browser SpeechRecognition / Vosk.
    data = { "speaker": str, "text": str }
    """
    if not _gm_captions_ready:
        return
    try:
        speaker = data.get("speaker", "Unknown")
        text    = data.get("text", "")
        payload = _get_gm_mgr().on_partial(speaker, text)
        if payload:
            socketio.emit("gm_caption", payload)
    except Exception as e:
        print(f"[gm_partial Error] {e}")


@socketio.on("gm_final")
def handle_gm_final(data):
    """
    Receive Whisper's accurate final transcription for a speaker.
    data = { "speaker": str, "text": str }
    """
    if not _gm_captions_ready:
        return
    try:
        speaker = data.get("speaker", "Unknown")
        text    = data.get("text", "")
        payload = _get_gm_mgr().on_final(speaker, text)
        if payload:
            socketio.emit("gm_caption", payload)
    except Exception as e:
        print(f"[gm_final Error] {e}")


@socketio.on("gm_silence")
def handle_gm_silence(data):
    """
    Notify that a speaker has gone silent — auto-finalize their current block.
    data = { "speaker": str }
    """
    if not _gm_captions_ready:
        return
    try:
        speaker = data.get("speaker", "Unknown")
        payload = _get_gm_mgr().on_silence(speaker)
        if payload:
            socketio.emit("gm_caption", payload)
    except Exception as e:
        print(f"[gm_silence Error] {e}")


@socketio.on("gm_reset")
def handle_gm_reset(data):
    """Reset all Google Meet caption state (call on meeting start)."""
    if not _gm_captions_ready:
        return
    try:
        _get_gm_mgr().reset()
        print("[GM] Caption state reset for new meeting.")
    except Exception as e:
        print(f"[gm_reset Error] {e}")


if __name__ == "__main__":
    # Make sure you've installed:
    # pip install ffmpeg-python deep-translator flask flask-socketio librosa scikit-learn openai-whisper flask-cors
    socketio.run(app, host="0.0.0.0", port=5002, debug=True, allow_unsafe_werkzeug=True, use_reloader=False)
