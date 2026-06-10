// Simple localStorage-backed leave store for demo purposes
const PREFIX = "leaves_v1";

function getKey(empId) {
  return `${PREFIX}_emp_${empId}`;
}

export function readEmpData(empId) {
  try {
    const raw = localStorage.getItem(getKey(empId));
    return raw ? JSON.parse(raw) : { recent: null, history: [] };
  } catch (e) {
    console.error("leaveStore: read error", e);
    return { recent: null, history: [] };
  }
}

export function writeEmpData(empId, data) {
  try {
    localStorage.setItem(getKey(empId), JSON.stringify(data));
  } catch (e) {
    console.error("leaveStore: write error", e);
  }
}

export function getRecentLeave(empId) {
  return readEmpData(empId).recent;
}

export function setRecentLeave(empId, leave) {
  const data = readEmpData(empId);
  data.recent = leave || null;
  writeEmpData(empId, data);
}

export function clearRecentLeave(empId) {
  const data = readEmpData(empId);
  data.recent = null;
  writeEmpData(empId, data);
}

export function getLeaveHistory(empId) {
  return readEmpData(empId).history || [];
}

export function addToLeaveHistory(empId, entry) {
  const data = readEmpData(empId);
  data.history = data.history || [];
  data.history.unshift(entry);

  // Optional: limit history records
  if (data.history.length > 100) data.history = data.history.slice(0, 100);

  writeEmpData(empId, data);
}

// Update the status of the recent leave (if present)
export function updateRecentLeaveStatus(empId, newStatus) {
  const data = readEmpData(empId);
  if (!data.recent) return;
  data.recent.status = newStatus;
  data.recent.processedAt = new Date().toISOString();
  writeEmpData(empId, data);
}
