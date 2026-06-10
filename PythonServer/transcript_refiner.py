"""
transcript_refiner.py
=====================
Speech-to-Text Refinement System
---------------------------------
Aligns a fast (low-accuracy) Vosk real-time transcript with an accurate Whisper
transcript, corrects errors, removes filler words, fixes grammar/punctuation,
and returns clean timestamped captions grouped by topic paragraph.

Rules:
  - Prefer Whisper text when conflicts occur
  - Use Vosk text only when Whisper chunk is missing for that time window
  - Remove filler words: um, uh, hmm, like (standalone), you know, etc.
  - Fix grammar and punctuation via simple heuristics
  - Group into readable paragraphs

Usage (standalone):
    from transcript_refiner import TranscriptRefiner
    refiner = TranscriptRefiner()
    result = refiner.refine(vosk_chunks, whisper_chunks)
    print(result["formatted"])

Used by app.py via the /api/refine-transcript endpoint.
"""

import re
import math
from datetime import datetime
from typing import List, Dict, Optional


# ─────────────────────────────────────────────
# FILLER WORDS to strip from final output
# ─────────────────────────────────────────────
FILLER_PATTERNS = [
    r'\bum+\b',
    r'\buh+\b',
    r'\bhmm+\b',
    r'\byou know\b',
    r'\bi mean\b',
    r'\bactually\b(?=\s+actually)',  # duplicate "actually actually"
    r'\bso+\b(?=\s+so+\b)',         # duplicate "so so"
    r'\bright\s*\?\s*(?=right)',    # duplicate "right? right"
    r'\blike\b(?=\s+like\b)',       # duplicate "like like"
    r'\bokay so\b',
    r'\bbasically\b(?=\s+basically)', # duplicate
]

FILLER_STANDALONE = re.compile(
    r'\b(um+|uh+|hmm+|mhm+|erm+)\b', re.IGNORECASE
)


def _seconds_from_hhmm(ts: str) -> float:
    """Convert HH:MM or HH:MM:SS string to total seconds."""
    try:
        parts = ts.strip().split(":")
        if len(parts) == 2:
            return int(parts[0]) * 3600 + int(parts[1]) * 60
        elif len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    except Exception:
        pass
    return 0.0


def _seconds_to_hhmm(seconds: float) -> str:
    """Convert seconds to HH:MM:SS display string."""
    seconds = max(0, int(seconds))
    h, r = divmod(seconds, 3600)
    m, s = divmod(r, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


def _clean_text(text: str) -> str:
    """
    Remove filler words and noise from a text string.
    - Strip standalone fillers (um, uh, hmm)
    - Remove double spaces
    - Capitalize first letter of each sentence
    - Ensure ends with punctuation
    """
    if not text:
        return ""

    # Remove standalone fillers
    text = FILLER_STANDALONE.sub("", text)

    # Remove duplicate filler phrases
    for pat in FILLER_PATTERNS:
        text = re.sub(pat, "", text, flags=re.IGNORECASE)

    # Collapse multiple spaces / commas
    text = re.sub(r'\s{2,}', ' ', text)
    text = re.sub(r',\s*,', ',', text)
    text = re.sub(r'\s+([,\.?!])', r'\1', text)   # no space before punctuation
    text = re.sub(r'([,\.?!])\s*([,\.?!])', r'\1', text)  # double punctuation

    text = text.strip(" ,")

    if not text:
        return ""

    # Capitalize first letter
    text = text[0].upper() + text[1:]

    # Ensure sentence ends with punctuation
    if text and text[-1] not in ".!?":
        text += "."

    return text


def _overlap_seconds(a_start, a_end, b_start, b_end) -> float:
    """Return how many seconds [a_start,a_end] and [b_start,b_end] overlap."""
    return max(0.0, min(a_end, b_end) - max(a_start, b_start))


# ─────────────────────────────────────────────
# Core Alignment Logic
# ─────────────────────────────────────────────

class TranscriptRefiner:
    """
    Aligns Vosk real-time transcript chunks with Whisper accurate chunks.
    Produces clean, timestamped, paragraph-grouped captions.

    Chunk format expected:
    {
        "start":   float | "HH:MM" | "HH:MM:SS",  # required
        "end":     float | "HH:MM" | "HH:MM:SS",  # optional; start+window used if missing
        "text":    str,
        "speaker": str  (optional)
    }
    """

    DEFAULT_WINDOW      = 4.0   # seconds — assumed chunk window if no "end"
    OVERLAP_THRESHOLD   = 0.5   # seconds — min overlap to consider a match
    PARAGRAPH_GAP       = 8.0   # seconds of silence → new paragraph
    MAX_SENTENCE_WORDS  = 25    # split into multiple lines if longer

    def __init__(self):
        pass

    # ── public ──────────────────────────────

    def refine(
        self,
        vosk_chunks: List[Dict],
        whisper_chunks: List[Dict],
        speaker_label: Optional[str] = None
    ) -> Dict:
        """
        Main entry point.

        Parameters
        ----------
        vosk_chunks    : list of Vosk chunk dicts
        whisper_chunks : list of Whisper chunk dicts
        speaker_label  : optional override speaker name for all lines

        Returns
        -------
        dict with keys:
            "captions"   : list of refined caption dicts
            "formatted"  : human-readable string (for display / socket emit)
            "paragraphs" : list of paragraph strings (topic-grouped)
        """
        vosk_norm    = self._normalize_chunks(vosk_chunks)
        whisper_norm = self._normalize_chunks(whisper_chunks)

        aligned = self._align(vosk_norm, whisper_norm)
        captions = self._build_captions(aligned, speaker_label)
        formatted, paragraphs = self._format_output(captions)

        return {
            "captions":   captions,
            "formatted":  formatted,
            "paragraphs": paragraphs
        }

    # ── private helpers ──────────────────────

    def _normalize_chunks(self, chunks: List[Dict]) -> List[Dict]:
        """Normalize start/end fields to float seconds, sort by start."""
        result = []
        for c in chunks:
            text = (c.get("text") or "").strip()
            if not text:
                continue

            raw_start = c.get("start", 0)
            raw_end   = c.get("end", None)

            start = self._parse_time(raw_start)
            end   = self._parse_time(raw_end) if raw_end is not None else start + self.DEFAULT_WINDOW

            if end <= start:
                end = start + self.DEFAULT_WINDOW

            result.append({
                "start":   start,
                "end":     end,
                "text":    text,
                "speaker": c.get("speaker", ""),
            })

        result.sort(key=lambda x: x["start"])
        return result

    def _parse_time(self, val) -> float:
        """Accept float seconds or HH:MM / HH:MM:SS string."""
        if isinstance(val, (int, float)):
            return float(val)
        if isinstance(val, str):
            return _seconds_from_hhmm(val)
        return 0.0

    def _align(self, vosk: List[Dict], whisper: List[Dict]) -> List[Dict]:
        """
        For each Vosk chunk, find overlapping Whisper chunks.
        - If Whisper overlap found → use Whisper text (prefer accuracy)
        - Else → use Vosk text (fill the gap)
        Merge consecutive Whisper chunks that cover same Vosk window.
        """
        used_whisper = set()   # indices already consumed
        aligned = []

        for vi, v_chunk in enumerate(vosk):
            v_start = v_chunk["start"]
            v_end   = v_chunk["end"]

            # Find all Whisper chunks overlapping this Vosk chunk
            matches = []
            for wi, w_chunk in enumerate(whisper):
                overlap = _overlap_seconds(v_start, v_end, w_chunk["start"], w_chunk["end"])
                if overlap >= self.OVERLAP_THRESHOLD:
                    matches.append((wi, w_chunk, overlap))

            if matches:
                # Sort by overlap descending, pick best / merge all
                matches.sort(key=lambda x: -x[2])
                whisper_text = " ".join(m[1]["text"] for m in matches)
                for wi, _, _ in matches:
                    used_whisper.add(wi)
                speaker = matches[0][1].get("speaker") or v_chunk.get("speaker", "")
                aligned.append({
                    "start":   v_start,
                    "end":     v_end,
                    "text":    whisper_text,
                    "source":  "whisper",
                    "speaker": speaker,
                })
            else:
                # No Whisper match → fall back to Vosk
                aligned.append({
                    "start":   v_start,
                    "end":     v_end,
                    "text":    v_chunk["text"],
                    "source":  "vosk",
                    "speaker": v_chunk.get("speaker", ""),
                })

        # Append any Whisper chunks that have NO corresponding Vosk chunk
        # (whisper captured audio that vosk missed entirely)
        for wi, w_chunk in enumerate(whisper):
            if wi not in used_whisper:
                aligned.append({
                    "start":   w_chunk["start"],
                    "end":     w_chunk["end"],
                    "text":    w_chunk["text"],
                    "source":  "whisper",
                    "speaker": w_chunk.get("speaker", ""),
                })

        aligned.sort(key=lambda x: x["start"])
        return aligned

    def _build_captions(self, aligned: List[Dict], speaker_label: Optional[str]) -> List[Dict]:
        """Clean each aligned chunk and produce caption dicts."""
        captions = []
        for item in aligned:
            text = _clean_text(item["text"])
            if not text:
                continue

            # Split long sentences into shorter caption lines
            words = text.split()
            if len(words) > self.MAX_SENTENCE_WORDS:
                lines = self._split_sentence(text)
            else:
                lines = [text]

            # Distribute time evenly across split lines
            duration  = max(item["end"] - item["start"], 0.5)
            per_line  = duration / len(lines)

            speaker = speaker_label or item.get("speaker") or "Speaker"

            for i, line in enumerate(lines):
                line_start = item["start"] + i * per_line
                captions.append({
                    "timestamp": _seconds_to_hhmm(line_start),
                    "start_sec": line_start,
                    "text":      line,
                    "speaker":   speaker,
                    "source":    item["source"],
                })

        return captions

    def _split_sentence(self, text: str) -> List[str]:
        """
        Split long text at natural punctuation or every MAX_SENTENCE_WORDS words.
        Returns a list of clean shorter strings.
        """
        # First try splitting on sentence-ending punctuation
        parts = re.split(r'(?<=[.!?])\s+', text)
        result = []
        for part in parts:
            words = part.split()
            while len(words) > self.MAX_SENTENCE_WORDS:
                chunk = words[:self.MAX_SENTENCE_WORDS]
                words = words[self.MAX_SENTENCE_WORDS:]
                chunk_text = " ".join(chunk)
                if chunk_text[-1] not in ".!?,":
                    chunk_text += ","
                result.append(chunk_text)
            if words:
                result.append(" ".join(words))
        return [r for r in result if r.strip()]

    def _format_output(self, captions: List[Dict]):
        """
        Build human-readable string and paragraph groups.
        Paragraphs are separated by PARAGRAPH_GAP seconds of silence.
        """
        if not captions:
            return "(No speech detected.)", []

        paragraphs  = []
        current_par = []
        prev_end    = None

        for cap in captions:
            start = cap["start_sec"]
            if prev_end is not None and (start - prev_end) >= self.PARAGRAPH_GAP:
                if current_par:
                    paragraphs.append(current_par)
                    current_par = []

            current_par.append(cap)
            prev_end = start + 2.0  # assume ~2s per caption line

        if current_par:
            paragraphs.append(current_par)

        lines = []
        para_strings = []

        for pi, para in enumerate(paragraphs):
            para_lines = []
            for cap in para:
                speaker_part = f"[{cap['speaker']}] " if cap.get("speaker") else ""
                line = f"[{cap['timestamp']}] {speaker_part}{cap['text']}"
                lines.append(line)
                para_lines.append(line)
            para_strings.append("\n".join(para_lines))
            if pi < len(paragraphs) - 1:
                lines.append("")  # blank line between paragraphs

        formatted = "\n".join(lines)
        return formatted, para_strings


# ─────────────────────────────────────────────
# Module-level singleton (shared across requests)
# ─────────────────────────────────────────────
_refiner_instance: Optional[TranscriptRefiner] = None


def get_refiner() -> TranscriptRefiner:
    global _refiner_instance
    if _refiner_instance is None:
        _refiner_instance = TranscriptRefiner()
    return _refiner_instance


# =============================================================================
# Google Meet-Style Live Caption Manager
# =============================================================================
import threading as _threading
import uuid as _uuid


def _new_block_id() -> str:
    return str(_uuid.uuid4())[:8]


def _clean_partial(text: str) -> str:
    """Light filler removal for real-time partials — fast, no heavy processing."""
    if not text:
        return ""
    text = FILLER_STANDALONE.sub("", text)
    text = re.sub(r"\s{2,}", " ", text).strip()
    if text:
        text = text[0].upper() + text[1:]
    return text


def _new_words_only(existing: str, incoming: str) -> str:
    """
    Return words from `incoming` not already at the tail of `existing`.
    Prevents duplication when partials overlap.

    Example:
        existing = "Hello how are you"
        incoming = "Hello how are you doing today"
        returns  = "doing today"
    """
    if not existing:
        return incoming
    ex_words = existing.lower().split()
    in_words = incoming.split()
    in_lower = [w.lower() for w in in_words]
    best_cut = 0
    for n in range(min(len(ex_words), len(in_words)), 0, -1):
        if ex_words[-n:] == in_lower[:n]:
            best_cut = n
            break
    return " ".join(in_words[best_cut:])


class _SpeakerBlock:
    """Internal per-speaker live caption state."""
    __slots__ = ("block_id", "sentence", "last_raw", "last_time")

    def __init__(self):
        self.block_id  = _new_block_id()
        self.sentence  = ""       # accumulated clean sentence
        self.last_raw  = ""       # last raw partial (for dedup)
        self.last_time = 0.0

    def reset(self):
        self.block_id  = _new_block_id()
        self.sentence  = ""
        self.last_raw  = ""
        self.last_time = 0.0


class GoogleMeetCaptionManager:
    """
    Stateful Google Meet-style live caption state machine.

    One instance per meeting/session (use get_caption_manager() for shared singleton).
    Thread-safe.

    Rules enforced
    ──────────────
    1. Same speaker → same block, always extend (no word-count splits)
    2. Speaker changes → finalize old block, start new
    3. Partial arrives → append NEW words only (dedup tail)
    4. Whisper final arrives → correct full sentence, seal block
    5. Silence detected → auto-finalize whatever is in buffer
    6. No duplication, no resets, no flicker

    Output payload format
    ─────────────────────
    {
        "blockId":   str,   # stable ID — frontend uses this to update existing bubble
        "speaker":   str,
        "text":      str,   # full text to display (rolling window applied)
        "isFinal":   bool,
        "timestamp": str    # "HH:MM:SS"
    }
    """

    ROLLING_WINDOW_WORDS = 60   # keep last N words visible (Google Meet ~2 lines)

    def __init__(self):
        self._blocks: dict[str, _SpeakerBlock] = {}
        self._lock = _threading.Lock()

    # ── Public API ────────────────────────────────────────────────────────────

    def on_partial(self, speaker: str, raw_text: str) -> Optional[Dict]:
        """
        Process a partial / interim transcript result.
        Call this with every real-time partial from SpeechRecognition or Vosk.
        Returns emit payload, or None if nothing new.
        """
        cleaned = _clean_partial(raw_text)
        if not cleaned:
            return None

        with self._lock:
            block = self._get_block(speaker)

            # Skip if identical to last partial (no change)
            if cleaned.lower() == block.last_raw.lower():
                return None

            # Append only truly new words
            new_words = _new_words_only(block.sentence, cleaned)
            if not new_words:
                block.last_raw = cleaned
                return None

            block.sentence  = (block.sentence + " " + new_words).strip()
            block.last_raw  = cleaned
            block.last_time = time.time()

            display = self._rolling_window(block.sentence)

            return {
                "blockId":   block.block_id,
                "speaker":   speaker,
                "text":      display,
                "isFinal":   False,
                "timestamp": _seconds_to_hhmm(time.time()),
            }

    def on_final(self, speaker: str, whisper_text: str) -> Optional[Dict]:
        """
        Process Whisper's accurate final transcription.
        Replaces current block with corrected text, seals block.
        Returns emit payload, or None.
        """
        cleaned = _clean_text(whisper_text)
        if not cleaned:
            return None

        with self._lock:
            block    = self._get_block(speaker)
            old_id   = block.block_id
            payload  = {
                "blockId":   old_id,
                "speaker":   speaker,
                "text":      cleaned,
                "isFinal":   True,
                "timestamp": _seconds_to_hhmm(time.time()),
            }
            # Fresh block ready for next utterance
            block.reset()
            return payload

    def on_silence(self, speaker: str) -> Optional[Dict]:
        """
        Call when VAD detects silence > threshold for this speaker.
        Finalizes current incomplete sentence (no Whisper correction needed).
        """
        with self._lock:
            if speaker not in self._blocks:
                return None
            block = self._blocks[speaker]
            if not block.sentence:
                return None

            text   = block.sentence.rstrip()
            if text and text[-1] not in ".!?":
                text += "."
            old_id = block.block_id
            block.reset()

            return {
                "blockId":   old_id,
                "speaker":   speaker,
                "text":      text,
                "isFinal":   True,
                "timestamp": _seconds_to_hhmm(time.time()),
            }

    def reset(self):
        """Reset all state (call at meeting start / end)."""
        with self._lock:
            self._blocks.clear()

    # ── Private ───────────────────────────────────────────────────────────────

    def _get_block(self, speaker: str) -> _SpeakerBlock:
        if speaker not in self._blocks:
            self._blocks[speaker] = _SpeakerBlock()
        return self._blocks[speaker]

    def _rolling_window(self, text: str) -> str:
        words = text.split()
        if len(words) <= self.ROLLING_WINDOW_WORDS:
            return text
        return "… " + " ".join(words[-self.ROLLING_WINDOW_WORDS:])


# ── Google Meet Caption Manager singleton ────────────────────────────────────
_gm_manager_instance: Optional[GoogleMeetCaptionManager] = None
_gm_manager_lock = _threading.Lock()


def get_caption_manager() -> GoogleMeetCaptionManager:
    """Return the shared GoogleMeetCaptionManager instance (thread-safe lazy init)."""
    global _gm_manager_instance
    if _gm_manager_instance is None:
        with _gm_manager_lock:
            if _gm_manager_instance is None:
                _gm_manager_instance = GoogleMeetCaptionManager()
    return _gm_manager_instance

