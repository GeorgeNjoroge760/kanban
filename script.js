/* ===== State ===== */
let tasks = [];
let activityLog = [];
let currentEditId = null;
let deleteTargetId = null;
let draggedTaskId = null;

const TASKS_KEY = 'taskflow_tasks';
const ACTIVITY_KEY = 'taskflow_activity';
const THEME_KEY = 'taskflow_theme';

const columns = ['todo', 'in-progress', 'done'];

/* ===== DOM References ===== */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const todoBody = $('#todoBody');
const inProgressBody = $('#inProgressBody');
const doneBody = $('#doneBody');
const todoCount = $('#todoCount');
const inProgressCount = $('#inProgressCount');
const doneCount = $('#doneCount');
const totalTasks = $('#totalTasks');

const addTaskForm = $('#addTaskForm');
const newTaskTitle = $('#newTaskTitle');
const newTaskDesc = $('#newTaskDesc');
const newTaskCategory = $('#newTaskCategory');
const newTaskPriority = $('#newTaskPriority');
const newTaskDate = $('#newTaskDate');

const searchInput = $('#searchInput');
const filterPriority = $('#filterPriority');
const filterStatus = $('#filterStatus');
const filterCategory = $('#filterCategory');
const clearFiltersBtn = $('#clearFiltersBtn');

const themeToggle = $('#themeToggle');
const iconMoon = themeToggle.querySelector('.icon-moon');
const iconSun = themeToggle.querySelector('.icon-sun');

const editModal = $('#editModal');
const editTaskForm = $('#editTaskForm');
const editTaskTitle = $('#editTaskTitle');
const editTaskDesc = $('#editTaskDesc');
const editTaskCategory = $('#editTaskCategory');
const editTaskPriority = $('#editTaskPriority');
const editTaskDate = $('#editTaskDate');
const editTaskId = $('#editTaskId');
const modalClose = $('#modalClose');
const modalCancel = $('#modalCancel');

const confirmModal = $('#confirmModal');
const confirmDelete = $('#confirmDelete');
const confirmCancel = $('#confirmCancel');

const statTotalValue = $('#statTotalValue');
const statTodoValue = $('#statTodoValue');
const statProgressValue = $('#statProgressValue');
const statDoneValue = $('#statDoneValue');
const statCompletionValue = $('#statCompletionValue');
const progressFill = $('#progressFill');

const activityBody = $('#activityBody');
const clearActivityBtn = $('#clearActivityBtn');

const exportJsonBtn = $('#exportJsonBtn');
const exportCsvBtn = $('#exportCsvBtn');

/* ===== Utility ===== */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function getColumnBody(column) {
  if (column === 'todo') return todoBody;
  if (column === 'in-progress') return inProgressBody;
  return doneBody;
}

function getColumnCount(column) {
  if (column === 'todo') return todoCount;
  if (column === 'in-progress') return inProgressCount;
  return doneCount;
}

function getColumnEmpty(column) {
  if (column === 'todo') return $('#todoEmpty');
  if (column === 'in-progress') return $('#inProgressEmpty');
  return $('#doneEmpty');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(timestamp) {
  const d = new Date(timestamp);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + 'T00:00:00');
  return due < today;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function nowISO() {
  return new Date().toISOString();
}

/* ===== Storage ===== */
function saveTasks() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function loadTasks() {
  const stored = localStorage.getItem(TASKS_KEY);
  if (stored) {
    try { tasks = JSON.parse(stored); } catch { tasks = []; }
  }
}

function saveActivity() {
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activityLog));
}

function loadActivity() {
  const stored = localStorage.getItem(ACTIVITY_KEY);
  if (stored) {
    try { activityLog = JSON.parse(stored); } catch { activityLog = []; }
  }
}

function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

function loadTheme() {
  return localStorage.getItem(THEME_KEY) || 'light';
}

/* ===== Activity Log ===== */
function logActivity(type, detail) {
  const icons = {
    created: '&#9989;',
    edited: '&#9998;',
    moved: '&#128260;',
    deleted: '&#128465;',
  };
  activityLog.unshift({
    id: generateId(),
    type: type,
    detail: detail,
    icon: icons[type] || '&#128196;',
    timestamp: nowISO(),
  });
  if (activityLog.length > 100) activityLog = activityLog.slice(0, 100);
  saveActivity();
  renderActivity();
}

function renderActivity() {
  if (activityLog.length === 0) {
    activityBody.innerHTML = `
      <div class="activity-empty">
        <span class="empty-icon" aria-hidden="true">&#128340;</span>
        <p class="empty-text">No activity yet</p>
      </div>`;
    return;
  }
  activityBody.innerHTML = activityLog.map((a) => `
    <div class="activity-item">
      <span class="activity-icon" aria-hidden="true">${a.icon}</span>
      <div class="activity-content">
        <div class="activity-text">${a.detail}</div>
        <div class="activity-time">${formatDateTime(a.timestamp)}</div>
      </div>
    </div>
  `).join('');
}

function clearActivity() {
  activityLog = [];
  saveActivity();
  renderActivity();
}

clearActivityBtn.addEventListener('click', clearActivity);

/* ===== Filters ===== */
function getActiveFilters() {
  return {
    priority: filterPriority.value,
    status: filterStatus.value,
    category: filterCategory.value,
  };
}

function taskMatchesFilters(task) {
  const f = getActiveFilters();
  if (f.priority !== 'all' && task.priority !== f.priority) return false;
  if (f.status !== 'all' && task.column !== f.status) return false;
  if (f.category !== 'all' && task.category !== f.category) return false;
  return true;
}

function applyFiltersAndSearch() {
  const query = searchInput.value.trim().toLowerCase();
  const cards = $$('.task-card');
  cards.forEach((card) => {
    const taskId = card.dataset.id;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) { card.classList.add('hidden'); return; }
    const matchesSearch = !query || task.title.toLowerCase().includes(query);
    const matchesFilters = taskMatchesFilters(task);
    if (matchesSearch && matchesFilters) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
  updateColumnVisibility();
}

function updateColumnVisibility() {
  columns.forEach((col) => {
    const body = getColumnBody(col);
    const visible = body.querySelectorAll('.task-card:not(.hidden)');
    const empty = getColumnEmpty(col);
    empty.style.display = visible.length === 0 ? 'flex' : 'none';
  });
}

function clearFilters() {
  filterPriority.value = 'all';
  filterStatus.value = 'all';
  filterCategory.value = 'all';
  applyFiltersAndSearch();
}

clearFiltersBtn.addEventListener('click', clearFilters);
filterPriority.addEventListener('change', applyFiltersAndSearch);
filterStatus.addEventListener('change', applyFiltersAndSearch);
filterCategory.addEventListener('change', applyFiltersAndSearch);

/* ===== Statistics ===== */
function updateStatistics() {
  const total = tasks.length;
  const todo = tasks.filter((t) => t.column === 'todo').length;
  const inProg = tasks.filter((t) => t.column === 'in-progress').length;
  const done = tasks.filter((t) => t.column === 'done').length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  statTotalValue.textContent = total;
  statTodoValue.textContent = todo;
  statProgressValue.textContent = inProg;
  statDoneValue.textContent = done;
  statCompletionValue.textContent = pct + '%';
  progressFill.style.width = pct + '%';
}

/* ===== Counts ===== */
function updateCounts() {
  columns.forEach((col) => {
    const count = tasks.filter((t) => t.column === col).length;
    getColumnCount(col).textContent = count;
  });
  totalTasks.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;
  updateStatistics();
}

/* ===== Render ===== */
function render() {
  columns.forEach((col) => {
    const body = getColumnBody(col);
    const colTasks = tasks.filter((t) => t.column === col);
    const existing = body.querySelectorAll('.task-card');
    existing.forEach((el) => el.remove());

    if (colTasks.length === 0) {
      getColumnEmpty(col).style.display = 'flex';
    } else {
      getColumnEmpty(col).style.display = 'none';
    }

    colTasks.forEach((task) => {
      body.appendChild(createTaskElement(task));
    });
  });
  updateCounts();
  applyFiltersAndSearch();
}

/* ===== Task Card ===== */
function createTaskElement(task) {
  const card = document.createElement('div');
  card.className = 'task-card';
  card.draggable = true;
  card.dataset.id = task.id;
  card.dataset.title = task.title.toLowerCase();

  const overdue = isOverdue(task.dueDate);
  const dateDisplay = formatDate(task.dueDate);
  const createdDisplay = formatDate(task.createdAt ? task.createdAt.split('T')[0] : '');

  card.innerHTML = `
    <div class="task-card-header">
      <span class="task-title">${escapeHtml(task.title)}</span>
      <div class="task-actions">
        <button class="btn-icon btn-edit" data-id="${task.id}" aria-label="Edit task" title="Edit">&#9998;</button>
        <button class="btn-icon btn-delete" data-id="${task.id}" aria-label="Delete task" title="Delete">&#128465;</button>
      </div>
    </div>
    ${task.description ? `<div class="task-desc">${escapeHtml(task.description)}</div>` : ''}
    <div class="task-card-meta">
      <span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span>
      ${task.category && task.category !== 'General' ? `<span class="category-badge">${escapeHtml(task.category)}</span>` : ''}
      ${dateDisplay ? `<span class="due-date${overdue ? ' overdue' : ''}">&#128197; ${dateDisplay}${overdue ? ' (overdue)' : ''}</span>` : ''}
    </div>
    ${createdDisplay ? `<div class="created-date">Created ${createdDisplay}</div>` : ''}
  `;

  card.addEventListener('dragstart', onDragStart);
  card.addEventListener('dragend', onDragEnd);

  card.querySelector('.btn-edit').addEventListener('click', (e) => {
    e.stopPropagation();
    openEditModal(task.id);
  });

  card.querySelector('.btn-delete').addEventListener('click', (e) => {
    e.stopPropagation();
    openConfirmModal(task.id);
  });

  return card;
}

/* ===== Drag & Drop ===== */
function onDragStart(e) {
  const card = e.target.closest('.task-card');
  if (!card) return;
  draggedTaskId = card.dataset.id;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', draggedTaskId);
}

function onDragEnd(e) {
  const card = e.target.closest('.task-card');
  if (card) card.classList.remove('dragging');
  $$('.column.drag-over').forEach((col) => col.classList.remove('drag-over'));
  draggedTaskId = null;
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const column = e.currentTarget.closest('.column');
  if (column) column.classList.add('drag-over');
}

function onDragLeave(e) {
  const column = e.currentTarget.closest('.column');
  if (column) column.classList.remove('drag-over');
}

function onDrop(e) {
  e.preventDefault();
  const column = e.currentTarget.closest('.column');
  if (!column) return;
  column.classList.remove('drag-over');

  const id = e.dataTransfer.getData('text/plain');
  if (!id) return;

  const targetColumn = column.dataset.column;
  const task = tasks.find((t) => t.id === id);
  if (!task || task.column === targetColumn) return;

  const fromCol = task.column;
  task.column = targetColumn;
  saveTasks();
  render();
  logActivity('moved', `<strong>${escapeHtml(task.title)}</strong> moved from <em>${formatColumn(fromCol)}</em> to <em>${formatColumn(targetColumn)}</em>`);
}

function formatColumn(col) {
  if (col === 'todo') return 'To Do';
  if (col === 'in-progress') return 'In Progress';
  return 'Done';
}

columns.forEach((col) => {
  const body = getColumnBody(col);
  body.addEventListener('dragover', onDragOver);
  body.addEventListener('dragleave', onDragLeave);
  body.addEventListener('drop', onDrop);
});

/* ===== Add Task ===== */
addTaskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = newTaskTitle.value.trim();
  if (!title) return;

  const task = {
    id: generateId(),
    title: title,
    description: newTaskDesc.value.trim(),
    category: newTaskCategory.value,
    priority: newTaskPriority.value,
    dueDate: newTaskDate.value,
    createdAt: nowISO(),
    column: 'todo',
  };

  tasks.push(task);
  saveTasks();
  render();

  newTaskTitle.value = '';
  newTaskDesc.value = '';
  newTaskCategory.value = 'General';
  newTaskDate.value = '';
  newTaskPriority.value = 'Medium';
  newTaskTitle.focus();

  logActivity('created', `<strong>${escapeHtml(task.title)}</strong> created in <em>To Do</em>`);
});

/* ===== Edit Task ===== */
function openEditModal(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  currentEditId = id;
  editTaskTitle.value = task.title;
  editTaskDesc.value = task.description || '';
  editTaskCategory.value = task.category || 'General';
  editTaskPriority.value = task.priority;
  editTaskDate.value = task.dueDate || '';
  editTaskId.value = id;
  editModal.classList.add('active');
  editModal.removeAttribute('hidden');
  editTaskTitle.focus();
}

function closeEditModal() {
  editModal.classList.remove('active');
  editModal.setAttribute('hidden', '');
  currentEditId = null;
}

editTaskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = editTaskTitle.value.trim();
  if (!title || !currentEditId) return;

  const task = tasks.find((t) => t.id === currentEditId);
  if (!task) return;

  task.title = title;
  task.description = editTaskDesc.value.trim();
  task.category = editTaskCategory.value;
  task.priority = editTaskPriority.value;
  task.dueDate = editTaskDate.value;

  saveTasks();
  render();
  closeEditModal();
  logActivity('edited', `<strong>${escapeHtml(task.title)}</strong> was edited`);
});

modalClose.addEventListener('click', closeEditModal);
modalCancel.addEventListener('click', closeEditModal);
editModal.addEventListener('click', (e) => {
  if (e.target === editModal) closeEditModal();
});

/* ===== Delete Task ===== */
function openConfirmModal(id) {
  deleteTargetId = id;
  confirmModal.classList.add('active');
  confirmModal.removeAttribute('hidden');
}

function closeConfirmModal() {
  confirmModal.classList.remove('active');
  confirmModal.setAttribute('hidden', '');
  deleteTargetId = null;
}

function executeDelete() {
  if (!deleteTargetId) return;
  const task = tasks.find((t) => t.id === deleteTargetId);
  const title = task ? task.title : 'Unknown';
  tasks = tasks.filter((t) => t.id !== deleteTargetId);
  saveTasks();
  render();
  closeConfirmModal();
  logActivity('deleted', `<strong>${escapeHtml(title)}</strong> was deleted`);
}

confirmDelete.addEventListener('click', executeDelete);
confirmCancel.addEventListener('click', closeConfirmModal);
confirmModal.addEventListener('click', (e) => {
  if (e.target === confirmModal) closeConfirmModal();
});

/* ===== Keyboard Escape ===== */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (editModal.classList.contains('active')) closeEditModal();
    if (confirmModal.classList.contains('active')) closeConfirmModal();
  }
});

/* ===== Search ===== */
searchInput.addEventListener('input', applyFiltersAndSearch);

/* ===== Theme ===== */
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  saveTheme(theme);
  if (theme === 'dark') {
    iconMoon.style.display = 'none';
    iconSun.style.display = 'inline';
  } else {
    iconMoon.style.display = 'inline';
    iconSun.style.display = 'none';
  }
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  setTheme(current === 'dark' ? 'light' : 'dark');
});

/* ===== Export ===== */
function exportJSON() {
  if (tasks.length === 0) { alert('No tasks to export.'); return; }
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'taskflow-tasks.json');
}

function exportCSV() {
  if (tasks.length === 0) { alert('No tasks to export.'); return; }
  const headers = ['ID', 'Title', 'Description', 'Category', 'Priority', 'Due Date', 'Created At', 'Status'];
  const rows = tasks.map((t) => [
    t.id,
    `"${t.title.replace(/"/g, '""')}"`,
    `"${(t.description || '').replace(/"/g, '""')}"`,
    t.category || 'General',
    t.priority,
    t.dueDate || '',
    t.createdAt ? t.createdAt.split('T')[0] : '',
    t.column,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  downloadBlob(blob, 'taskflow-tasks.csv');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

exportJsonBtn.addEventListener('click', exportJSON);
exportCsvBtn.addEventListener('click', exportCSV);

/* ===== Init ===== */
function init() {
  const theme = loadTheme();
  setTheme(theme);
  loadTasks();
  loadActivity();
  render();
  renderActivity();
}

init();
