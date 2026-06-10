import os
import json
import datetime
import sys

# Force UTF-8 for terminal (Crucial for Tamil, Hindi, etc. on Windows)
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stdin.reconfigure(encoding='utf-8')
    except AttributeError:
        pass # Older python versions

# --- CONFIGURATION ---
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "your_openai_api_key_here")

# Check for .env file if key is still default
if OPENAI_API_KEY == "your_openai_api_key_here":
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    if os.path.exists(env_path):
        with open(env_path, "r") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" in line:
                    key, val = line.split("=", 1)
                    if key.strip() == "OPENAI_API_KEY":
                        OPENAI_API_KEY = val.strip().strip("'").strip('"')
                        break
                elif line.startswith("sk-"):
                    OPENAI_API_KEY = line
                    break
# ADVANCED FEATURE 2: Auto-Saving with robust path handling
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR = os.path.join(BASE_DIR, "meeting_summaries")

def summarize_with_openai(text):
    """
    Tries GPT-4o-mini, then GPT-3.5-Turbo, then falls back to local.
    """
    if not OPENAI_API_KEY or OPENAI_API_KEY == "your_openai_api_key_here":
        return None
    
    from openai import OpenAI
    client = OpenAI(api_key=OPENAI_API_KEY)
    models_to_try = ["gpt-4o-mini", "gpt-3.5-turbo"]
    
    # ADVANCED FEATURE 1: Structured Output Prompting (Multilingual)
    prompt = f"""
    Generate a structured meeting summary.
    Use the EXACT SAME language as the transcript provided.
    Do NOT translate.
    Do NOT change the language.
    Return output strictly in the transcript language.

    Format the output with these sections:
    1. 📝 Executive Summary
    2. 👥 Participants
    3. 🔑 Key Discussion Points
    4. ✅ Action Items
    5. 📅 Next Meeting

    Meeting Notes:
    {text}
    """

    for model in models_to_try:
        try:
            print(f"Attempting summary with {model}...")
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": "You are a helpful assistant. You generate summaries in the same language as the input text."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"OpenAI {model} Failed: {e}")
            continue
            
    return None

def summarize_with_local_fallback(text):
    """Local CPU-based fallback (Multilingual T5)."""
    print("\n[Fallback] Using local small model (T5-Small)...")
    try:
        from transformers import pipeline
        # Note: T5-small supports many languages but is best at English. 
        # For local Tamil, it will try its best to condense the text.
        summarizer = pipeline("summarization", model="t5-small", device=-1)
        summary = summarizer(text, max_length=150, min_length=40, do_sample=False)
        return summary[0]['summary_text']
    except Exception as e:
        return f"Local Fallback Error: {str(e)}"

# ADVANCED FEATURE 2: Auto-Saving to Files
def save_summary(content, original_text):
    """Saves both the summary and original notes with a timestamp."""
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        
    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = os.path.join(OUTPUT_DIR, f"MoM_{timestamp}.txt")
    
    with open(filename, "w", encoding="utf-8") as f:
        f.write("=== MINUTES OF MEETING ===\n")
        f.write(f"Generated on: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")
        f.write(content)
        f.write("\n\n" + "="*30 + "\n")
        f.write("=== ORIGINAL NOTES ===\n")
        f.write(original_text)
    
    print(f"\n✅ Summary saved to: {filename}")
    return filename

if __name__ == "__main__":
    # ADVANCED FEATURE 3: Support for Multi-line Input
    print("--- 🎤 MEETING SUMMARIZER PRO ---")
    print("Paste your meeting notes below. To finish, press Enter then Ctrl+D (Linux/Mac) or Ctrl+Z (Windows).")
    
    # Read multiline input from user
    input_lines = []
    try:
        while True:
            line = input()
            input_lines.append(line)
    except EOFError:
        pass
    
    meeting_notes = "\n".join(input_lines) or "No notes provided."

    if meeting_notes.strip() == "No notes provided.":
        print("Empty notes. Exiting...")
    else:
        # Step 1: Generate Summary
        summary_result = summarize_with_openai(meeting_notes)
        if summary_result is None:
            summary_result = summarize_with_local_fallback(meeting_notes)

        # Step 2: Show Result
        print("\n" + "="*50)
        print("GENERATE MOM:")
        print("="*50)
        print(summary_result)

        # Step 3: Save to File
        save_summary(summary_result, meeting_notes)
