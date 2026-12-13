const STORAGE_KEY = "campusflow-data-v1";
const defaultData = { tasks: [], attendance: [], notes: [] };
let data = loadData();

const $ = (id) => document.getElementById(id);
function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; }
  catch { return structuredClone(defaultData); }
}
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); renderAll(); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function todayLabel() {
  $("dateLine").textContent = new Intl.DateTimeFormat("en", { weekday:"long", month:"long", day:"numeric" }).format(new Date()).toUpperCase();
}
function showView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active-view"));
  $(name + "View").classList.add("active-view");
  document.querySelectorAll(".nav-link").forEach(btn => btn.classList.toggle("active", btn.dataset.view === name));
  $("pageTitle").textContent = ({dashboard:"Dashboard",tasks:"My Tasks",attendance:"Attendance",notes:"Quick Notes"})[name];
}
document.querySelectorAll(".nav-link").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view)));
document.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.go)));

function taskMarkup(task, compact = false) {
  const due = task.due ? new Date(task.due + "T00:00:00").toLocaleDateString() : "No due date";
  return `<div class="task-row ${task.completed ? "is-done" : ""}">
    <input class="task-check" type="checkbox" data-toggle="${task.id}" ${task.completed ? "checked" : ""} aria-label="Mark ${escapeHTML(task.title)} complete">
    <div class="task-info"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(task.subject || "General")} · ${due}</small></div>
    ${compact ? "" : `<span class="priority ${escapeHTML(task.priority)}">${escapeHTML(task.priority)}</span><div class="row-actions"><button class="icon-button" data-edit="${task.id}" aria-label="Edit task">✎</button><button class="icon-button" data-delete-task="${task.id}" aria-label="Delete task">⌫</button></div>`}
  </div>`;
}
function renderTasks() {
  const query = $("taskSearch").value.trim().toLowerCase();
  const filter = $("taskFilter").value;
  const filtered = data.tasks.filter(t => (filter === "all" || (filter === "completed" ? t.completed : !t.completed)) &&
    (t.title + " " + t.subject).toLowerCase().includes(query));
  $("taskList").innerHTML = filtered.length ? filtered.map(t => taskMarkup(t)).join("") : `<div class="empty-state">No tasks found. Add a task to get started.</div>`;
  const recent = [...data.tasks].slice(-4).reverse();
  $("recentTasks").innerHTML = recent.length ? recent.map(t => taskMarkup(t, true)).join("") : `<div class="empty-state">Your latest tasks will appear here.</div>`;
}
function renderDashboard() {
  const total = data.tasks.length, completed = data.tasks.filter(t => t.completed).length;
  const percent = total ? Math.round(completed / total * 100) : 0;
  const sessions = data.attendance.reduce((sum, s) => sum + s.present + s.absent, 0);
  const present = data.attendance.reduce((sum, s) => sum + s.present, 0);
  const attendance = sessions ? Math.round(present / sessions * 100) : 0;
  $("totalTasks").textContent = total; $("completedTasks").textContent = completed;
  $("pendingTasks").textContent = total - completed; $("attendanceRate").textContent = attendance + "%";
  $("progressValue").textContent = percent + "%";
  $("progressRing").style.setProperty("--progress", percent + "%");
  $("progressCaption").textContent = total ? `${completed} of ${total} tasks completed` : "Add a task to get started.";
}
function renderAttendance() {
  $("attendanceList").innerHTML = data.attendance.length ? data.attendance.map(s => {
    const total = s.present + s.absent, rate = total ? Math.round(s.present / total * 100) : 0;
    return `<div class="attendance-row"><div class="attendance-subject"><strong>${escapeHTML(s.name)}</strong><small>${rate}% attendance · ${total} classes recorded</small></div><span class="attendance-count">${s.present}P / ${s.absent}A</span><button class="small-action present" data-attendance="present" data-id="${s.id}">Present</button><button class="small-action absent" data-attendance="absent" data-id="${s.id}">Absent</button><button class="small-action delete" data-delete-subject="${s.id}">×</button></div>`;
  }).join("") : `<div class="empty-state">No subjects yet. Add your first subject above.</div>`;
}
function renderNotes() {
  $("notesList").innerHTML = data.notes.length ? [...data.notes].reverse().map(n =>
    `<article class="note-card"><p>${escapeHTML(n.text)}</p><div><small>${new Date(n.created).toLocaleString()}</small><button class="icon-button" data-delete-note="${n.id}" aria-label="Delete note">⌫</button></div></article>`
  ).join("") : `<div class="empty-state">Your saved notes will appear here.</div>`;
}
function renderAll() { renderTasks(); renderDashboard(); renderAttendance(); renderNotes(); }
function openTaskDialog(task) {
  $("taskForm").reset(); $("taskId").value = task?.id || "";
  $("dialogTitle").textContent = task ? "Edit task" : "Add a task";
  $("taskTitle").value = task?.title || ""; $("taskSubject").value = task?.subject || "";
  $("taskDue").value = task?.due || ""; $("taskPriority").value = task?.priority || "Medium";
  $("taskDialog").showModal(); $("taskTitle").focus();
}
$("addTaskBtn").addEventListener("click", () => openTaskDialog());
$("closeDialog").addEventListener("click", () => $("taskDialog").close());
$("cancelDialog").addEventListener("click", () => $("taskDialog").close());
$("taskForm").addEventListener("submit", event => {
  event.preventDefault();
  const id = $("taskId").value || String(Date.now());
  const task = { id, title:$("taskTitle").value.trim(), subject:$("taskSubject").value.trim(), due:$("taskDue").value, priority:$("taskPriority").value, completed:data.tasks.find(t => t.id === id)?.completed || false };
  const index = data.tasks.findIndex(t => t.id === id);
  if (index >= 0) data.tasks[index] = task; else data.tasks.push(task);
  $("taskDialog").close(); saveData();
});
document.addEventListener("click", event => {
  const toggle = event.target.closest("[data-toggle]");
  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete-task]");
  const attendance = event.target.closest("[data-attendance]");
  const removeSubject = event.target.closest("[data-delete-subject]");
  const removeNote = event.target.closest("[data-delete-note]");
  if (toggle) { const t = data.tasks.find(x => x.id === toggle.dataset.toggle); if (t) t.completed = toggle.checked; saveData(); }
  if (edit) { const t = data.tasks.find(x => x.id === edit.dataset.edit); if (t) openTaskDialog(t); }
  if (remove && confirm("Delete this task?")) { data.tasks = data.tasks.filter(t => t.id !== remove.dataset.deleteTask); saveData(); }
  if (attendance) { const s = data.attendance.find(x => x.id === attendance.dataset.id); if (s) s[attendance.dataset.attendance]++; saveData(); }
  if (removeSubject && confirm("Delete this subject and its attendance record?")) { data.attendance = data.attendance.filter(s => s.id !== removeSubject.dataset.deleteSubject); saveData(); }
  if (removeNote) { data.notes = data.notes.filter(n => n.id !== removeNote.dataset.deleteNote); saveData(); }
});
$("taskSearch").addEventListener("input", renderTasks);
$("taskFilter").addEventListener("change", renderTasks);
$("attendanceForm").addEventListener("submit", event => {
  event.preventDefault(); const name = $("subjectName").value.trim();
  if (!name) return;
  if (data.attendance.some(s => s.name.toLowerCase() === name.toLowerCase())) { alert("This subject already exists."); return; }
  data.attendance.push({ id:String(Date.now()), name, present:0, absent:0 }); $("attendanceForm").reset(); saveData();
});
$("addNoteBtn").addEventListener("click", () => {
  const text = $("noteInput").value.trim(); if (!text) { $("noteInput").focus(); return; }
  data.notes.push({ id:String(Date.now()), text, created:new Date().toISOString() }); $("noteInput").value = ""; saveData();
});
$("themeToggle").addEventListener("click", () => { document.body.classList.toggle("dark"); localStorage.setItem("campusflow-theme", document.body.classList.contains("dark") ? "dark" : "light"); });
if (localStorage.getItem("campusflow-theme") === "dark") document.body.classList.add("dark");
todayLabel(); renderAll();
