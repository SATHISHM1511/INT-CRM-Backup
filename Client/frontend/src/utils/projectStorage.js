// src/utils/projectStorage.js

const PROJECT_KEY = "project_list";

/* GET ALL PROJECTS */
export function getAllProjects() {
  const data = localStorage.getItem(PROJECT_KEY);
  return data ? JSON.parse(data) : [];
}

/* SAVE NEW PROJECT */
export function saveProject(project) {
  const projects = getAllProjects();
  projects.push(project);
  localStorage.setItem(PROJECT_KEY, JSON.stringify(projects));
}

/* UPDATE PROJECT */
export function updateProject(id, updatedFields) {
  const projects = getAllProjects().map((p) =>
    p.id === id ? { ...p, ...updatedFields } : p
  );
  localStorage.setItem(PROJECT_KEY, JSON.stringify(projects));
}
