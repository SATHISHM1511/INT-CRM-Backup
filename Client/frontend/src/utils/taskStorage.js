// src/utils/taskStorage.js

const STORAGE_KEY = "employee_tasks";

/* Safe JSON Parse */
function safeParse(json) {
  try {
    return JSON.parse(json);
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

/* GET ALL TASKS */
export function getAllTasks() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? safeParse(data) : [];
}

/* SAVE NEW TASK */
export function saveTask(task) {
  const tasks = getAllTasks();
  tasks.push(task);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

/* UPDATE TASK */
export function updateTask(taskId, updatedFields) {
  const updated = getAllTasks().map((t) =>
    t.id === taskId ? { ...t, ...updatedFields } : t
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

/* ADD COMMENT (💥 THIS WAS MISSING) */
export function addComment(taskId, comment) {
  const tasks = getAllTasks();

  const updated = tasks.map((task) =>
    task.id === taskId
      ? { ...task, comments: [...task.comments, comment] }
      : task
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}
