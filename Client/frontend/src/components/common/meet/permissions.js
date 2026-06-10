// Ask for camera + microphone
export async function requestMediaPermissions() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: true
    });
    stream.getTracks().forEach(t => t.stop()); 
    return { granted: true };
  } catch (err) {
    console.error("Media permission denied:", err);
    return { granted: false, error: err.message };
  }
}

// Ask for microphone ONLY
export async function requestMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(t => t.stop());
    return { granted: true };
  } catch (err) {
    return { granted: false, error: err.message };
  }
}

// Ask for camera ONLY
export async function requestCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach(t => t.stop());
    return { granted: true };
  } catch (err) {
    return { granted: false, error: err.message };
  }
}

// Ask for screen-sharing
export async function requestScreenShare() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true
    });
    stream.getTracks().forEach(t => t.stop());
    return { granted: true };
  } catch (err) {
    return { granted: false, error: err.message };
  }
}
