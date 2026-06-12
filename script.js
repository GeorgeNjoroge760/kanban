/* ===== State ===== */
let tasks = [];
let currentEditId = null;
let deleteTargetId = null;
let draggedTaskId = null;

const STORAGE_KEY = 'kanban_tasks';
const THEME_KEY = 'kanban_theme';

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
const newTaskPriority = $('#newTaskPriority');
const newTaskDate = $('#newTaskDate');
const searchInput = $('#searchInput');
const themeToggle = $('#themeToggle');
const iconMoon = themeToggle.querySelector('.icon-moon');
const iconSun = themeToggle.querySelector('.icon-sun');
const editModal = $('#editModal');
const editTaskForm = $('#editTaskForm');
const editTaskTitle = $('#editTaskTitle');
const editTaskPriority = $('#editTaskPriority');
const editTaskDate = $('#editTaskDate');
const editTaskId = $('#editTaskId');
const modalClose = $('#modalClose');
const modalCancel = $('#modalCancel');
const confirmModal = $('#confirmModal');
const confirmDelete = $('#confirmDelete');
const confirmCancel = $('#confirmCancel');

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

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + 'T00:00:00');
  return due < today;
}

/* ===== Storage ===== */
function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadTasks() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      tasks = JSON.parse(stored);
    } catch {
      tasks = [];
    }
  }
}

function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

function loadTheme() {
  return localStorage.getItem(THEME_KEY) || 'light';
}

/* ===== Search ===== */
function filterTasks(query) {
  const cards = $$('.task-card');
  const lower = query.toLowerCase().trim();
  cards.forEach((card) => {
    const title = card.dataset.title.toLowerCase();
    if (!lower || title.includes(lower)) {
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
    const cards = body.querySelectorAll('.task-card:not(.hidden)');
    const empty = getColumnEmpty(col);
    if (cards.length === 0) {
      empty.style.display = 'flex';
    } else {
      empty.style.display = 'none';
    }
  });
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
}

function createTaskElement(task) {
  const card = document.createElement('div');
  card.className = 'task-card';
  card.draggable = true;
  card.dataset.id = task.id;
  card.dataset.title = task.title.toLowerCase();

  const overdue = isOverdue(task.dueDate);
  const dateDisplay = formatDate(task.dueDate);

  card.innerHTML = `
    <div class="task-card-header">
      <span class="task-title">${escapeHtml(task.title)}</span>
      <div class="task-actions">
        <button class="btn-icon btn-edit" data-id="${task.id}" aria-label="Edit task" title="Edit">&#9998;</button>
        <button class="btn-icon btn-delete" data-id="${task.id}" aria-label="Delete task" title="Delete">&#128465;</button>
      </div>
    </div>
    <div class="task-card-meta">
      <span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span>
      ${dateDisplay ? `<span class="due-date${overdue ? ' overdue' : ''}">&#128197; ${dateDisplay}${overdue ? ' (overdue)' : ''}</span>` : ''}
    </div>
  `;

  card.addEventListener('dragstart', onDragStart);
  card.addEventListener('dragend', onDragEnd);

  const editBtn = card.querySelector('.btn-edit');
  const deleteBtn = card.querySelector('.btn-delete');

  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openEditModal(task.id);
  });

  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openConfirmModal(task.id);
  });

  return card;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/* ===== Counts ===== */
function updateCounts() {
  columns.forEach((col) => {
    const count = tasks.filter((t) => t.column === col).length;
    getColumnCount(col).textContent = count;
  });
  totalTasks.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;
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
  document.querySelectorAll('.column.drag-over').forEach((col) => col.classList.remove('drag-over'));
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

  task.column = targetColumn;
  saveTasks();
  render();

  const searchVal = searchInput.value.trim();
  if (searchVal) filterTasks(searchVal);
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
    priority: newTaskPriority.value,
    dueDate: newTaskDate.value,
    column: 'todo',
  };

  tasks.push(task);
  saveTasks();
  render();

  newTaskTitle.value = '';
  newTaskDate.value = '';
  newTaskPriority.value = 'Medium';
  newTaskTitle.focus();

  const searchVal = searchInput.value.trim();
  if (searchVal) filterTasks(searchVal);
});

/* ===== Edit Task ===== */
function openEditModal(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  currentEditId = id;
  editTaskTitle.value = task.title;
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
  task.priority = editTaskPriority.value;
  task.dueDate = editTaskDate.value;

  saveTasks();
  render();
  closeEditModal();

  const searchVal = searchInput.value.trim();
  if (searchVal) filterTasks(searchVal);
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
  tasks = tasks.filter((t) => t.id !== deleteTargetId);
  saveTasks();
  render();
  closeConfirmModal();

  const searchVal = searchInput.value.trim();
  if (searchVal) filterTasks(searchVal);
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
searchInput.addEventListener('input', (e) => {
  filterTasks(e.target.value);
});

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

/* ===== Init ===== */
function init() {
  const theme = loadTheme();
  setTheme(theme);
  loadTasks();
  render();
}

init();
