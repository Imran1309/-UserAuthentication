/**
 * TaskFlow Application Frontend Logic
 * Implements CRUD operations, multi-view navigation, filters, statistics, theme toggle, and modals.
 */

// Application State
let tasksState = [];
let activeView = 'dashboard'; // 'dashboard', 'tasks', 'analytics', 'settings'

// Board Filter State
let priorityFilter = ''; 
let searchQuery = '';
let selectedPriorityTab = 'all';

// Table Filter State
let tableSearchQuery = '';
let tablePriorityFilter = '';
let tableStatusFilter = '';

// User Profile State
let userProfile = {
  name: 'Imran Khan',
  role: 'Project Manager'
};

// DOM Elements - Views
const viewDashboard = document.getElementById('view-dashboard');
const viewTasks = document.getElementById('view-tasks');
const viewAnalytics = document.getElementById('view-analytics');
const viewSettings = document.getElementById('view-settings');

// DOM Elements - Navigation
const navDashboard = document.getElementById('nav-dashboard');
const navTasks = document.getElementById('nav-tasks');
const navAnalytics = document.getElementById('nav-analytics');
const navSettings = document.getElementById('nav-settings');

// DOM Elements - Dashboard Stats
const countTotal = document.getElementById('count-total');
const countInProgress = document.getElementById('count-in-progress');
const countCompleted = document.getElementById('count-completed');
const countTodoBadge = document.getElementById('count-todo-badge');
const countInprogressBadge = document.getElementById('count-inprogress-badge');
const countDoneBadge = document.getElementById('count-done-badge');
const completionRateText = document.getElementById('completion-rate');
const rateBar = document.getElementById('rate-bar');

const listTodo = document.getElementById('list-todo');
const listInprogress = document.getElementById('list-inprogress');
const listDone = document.getElementById('list-done');

// DOM Elements - Board Filters
const searchInput = document.getElementById('search-input');
const prioritySelectFilter = document.getElementById('priority-select-filter');
const filterTabs = document.querySelectorAll('.filter-tab');
const themeToggleBtn = document.getElementById('theme-toggle');

// DOM Elements - Table View
const tasksTableBody = document.getElementById('tasks-table-body');
const tableSearchInput = document.getElementById('table-search-input');
const tablePriorityFilterSelect = document.getElementById('table-priority-filter');
const tableStatusFilterSelect = document.getElementById('table-status-filter');

// DOM Elements - Analytics View
const analyticsPercentage = document.getElementById('analytics-percentage');
const analyticsCountTodo = document.getElementById('analytics-count-todo');
const analyticsCountInprogress = document.getElementById('analytics-count-inprogress');
const analyticsCountDone = document.getElementById('analytics-count-done');
const chartBarHigh = document.getElementById('chart-bar-high');
const chartBarMedium = document.getElementById('chart-bar-medium');
const chartBarLow = document.getElementById('chart-bar-low');
const chartValHigh = document.getElementById('chart-val-high');
const chartValMedium = document.getElementById('chart-val-medium');
const chartValLow = document.getElementById('chart-val-low');
const analyticsOverdueList = document.getElementById('analytics-overdue-list');

// DOM Elements - Settings View
const settingsUsername = document.getElementById('settings-username');
const settingsUserrole = document.getElementById('settings-userrole');
const profileForm = document.getElementById('profile-settings-form');
const btnResetDb = document.getElementById('settings-reset-db-btn');
const btnClearDb = document.getElementById('settings-clear-db-btn');

// Sidebar user profile indicators
const sidebarUserName = document.querySelector('.user-profile .user-name');
const sidebarUserRole = document.querySelector('.user-profile .user-role');
const sidebarUserAvatar = document.querySelector('.user-profile .user-avatar');

// DOM Elements - Modal & Forms
const taskModal = document.getElementById('task-modal');
const taskForm = document.getElementById('task-form');
const modalTitle = document.getElementById('modal-title');
const taskIdInput = document.getElementById('task-id-input');
const taskTitleInput = document.getElementById('task-title-input');
const taskDescInput = document.getElementById('task-desc-input');
const taskStatusSelect = document.getElementById('task-status-select');
const taskPrioritySelect = document.getElementById('task-priority-select');
const taskDateInput = document.getElementById('task-date-input');

const modalCloseBtn = document.getElementById('modal-close-btn');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const quickAddBtn = document.getElementById('quick-add-btn');
const addColumnTaskBtns = document.querySelectorAll('.add-column-task-btn');
const toastContainer = document.getElementById('toast-container');

// Base Backend URL configuration
const BACKEND_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? ''
  : 'https://user-authentication-backend.onrender.com';

const API_URL = `${BACKEND_URL}/api/tasks`;
const AUTH_URL = `${BACKEND_URL}/api/auth`;

// Session Credentials
let token = localStorage.getItem('taskflow-token') || null;

// Auth DOM Elements
const authScreen = document.getElementById('auth-screen');
const appContainer = document.querySelector('.app-container');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabLoginBtn = document.getElementById('tab-login-btn');
const tabRegisterBtn = document.getElementById('tab-register-btn');
const navLogout = document.getElementById('nav-logout');

// Fetch wrapper with Authorization headers
async function apiFetch(url, options = {}) {
  const headers = options.headers || {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const mergedOptions = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  };

  try {
    const response = await fetch(url, mergedOptions);
    if (response.status === 401) {
      handleSessionExpired();
      throw new Error('Unauthorized');
    }
    return response;
  } catch (err) {
    if (err.message === 'Unauthorized') {
      throw err;
    }
    console.error('Fetch error:', err);
    throw err;
  }
}

function handleSessionExpired() {
  if (token) {
    token = null;
    localStorage.removeItem('taskflow-token');
    localStorage.removeItem('taskflow-profile');
    showToast('Session expired. Please log in again.', 'error');
  }
  showAuthScreen();
}

function showAuthScreen() {
  appContainer.classList.add('hidden');
  authScreen.classList.remove('hidden');
}

function showAppDashboard() {
  authScreen.classList.add('hidden');
  appContainer.classList.remove('hidden');
}

// Authentication Flow Setup
async function setupAuth() {
  if (!token) {
    showAuthScreen();
    return;
  }

  try {
    const response = await apiFetch(`${AUTH_URL}/me`);
    if (!response.ok) {
      throw new Error('Profile fetch failed');
    }
    const user = await response.json();
    userProfile = {
      name: user.name,
      role: user.role
    };
    localStorage.setItem('taskflow-profile', JSON.stringify(userProfile));
    loadProfile();
    showAppDashboard();
    fetchTasks();
  } catch (error) {
    console.warn('Auth token verification failed, redirecting to login:', error);
    token = null;
    localStorage.removeItem('taskflow-token');
    localStorage.removeItem('taskflow-profile');
    showAuthScreen();
  }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupTheme();
  setupAuth();
  setupEventListeners();
  switchView('dashboard');
});

// User Profile Management
function loadProfile() {
  const savedProfile = localStorage.getItem('taskflow-profile');
  if (savedProfile) {
    userProfile = JSON.parse(savedProfile);
  }
  // Apply to sidebar
  sidebarUserName.textContent = userProfile.name;
  sidebarUserRole.textContent = userProfile.role;
  
  // Update avatar initials
  const initials = userProfile.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  sidebarUserAvatar.textContent = initials || 'TF';
  
  // Set in Settings input fields
  settingsUsername.value = userProfile.name;
  settingsUserrole.value = userProfile.role;
}

async function saveProfile(e) {
  e.preventDefault();
  const name = settingsUsername.value.trim();
  const role = settingsUserrole.value.trim();

  if (!name || !role) {
    showToast('Name and designation are required', 'error');
    return;
  }

  try {
    const response = await apiFetch(`${AUTH_URL}/profile`, {
      method: 'PUT',
      body: JSON.stringify({ name, role })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to update profile');
    }

    const data = await response.json();
    userProfile = {
      name: data.user.name,
      role: data.user.role
    };
    
    localStorage.setItem('taskflow-profile', JSON.stringify(userProfile));
    
    // Update UI indicators
    sidebarUserName.textContent = userProfile.name;
    sidebarUserRole.textContent = userProfile.role;
    const initials = userProfile.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    sidebarUserAvatar.textContent = initials;
    
    // Welcome text header update
    const welcomeHeader = document.querySelector('.header-left h1 .highlight-text');
    if (welcomeHeader) {
      welcomeHeader.textContent = userProfile.name.split(' ')[0];
    }

    showToast('User profile updated successfully', 'success');
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error(error);
    showToast(error.message || 'Error updating profile', 'error');
  }
}

// Theme Management
function setupTheme() {
  const savedTheme = localStorage.getItem('taskflow-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('taskflow-theme', newTheme);
  updateThemeIcon(newTheme);
  showToast(`Switched to ${newTheme} theme`, 'info');
}

function updateThemeIcon(theme) {
  const icon = themeToggleBtn.querySelector('i');
  if (theme === 'dark') {
    icon.className = 'fa-solid fa-sun';
  } else {
    icon.className = 'fa-solid fa-moon';
  }
}

// Switch Views Functionality
function switchView(viewName) {
  activeView = viewName;
  
  // View element arrays
  const views = [
    { name: 'dashboard', element: viewDashboard, link: navDashboard },
    { name: 'tasks', element: viewTasks, link: navTasks },
    { name: 'analytics', element: viewAnalytics, link: navAnalytics },
    { name: 'settings', element: viewSettings, link: navSettings }
  ];

  views.forEach(v => {
    if (v.name === viewName) {
      v.element.classList.remove('hidden');
      v.link.parentElement.classList.add('active');
    } else {
      v.element.classList.add('hidden');
      v.link.parentElement.classList.remove('active');
    }
  });

  // Render elements specific to current view
  if (viewName === 'dashboard') {
    renderBoard();
  } else if (viewName === 'tasks') {
    renderTasksTable();
  } else if (viewName === 'analytics') {
    renderAnalytics();
  }
}

// Fetch Tasks from REST API
async function fetchTasks() {
  if (!token) return;
  showSkeletons();
  try {
    const response = await apiFetch(API_URL);
    if (!response.ok) throw new Error('Network response was not ok');
    tasksState = await response.json();
    
    // Render current active view
    if (activeView === 'dashboard') {
      renderBoard();
    } else if (activeView === 'tasks') {
      renderTasksTable();
    } else if (activeView === 'analytics') {
      renderAnalytics();
    }
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error('Error fetching tasks:', error);
    showToast('Failed to load tasks from server', 'error');
    clearSkeletons();
    showEmptyStates();
  }
}

// Skeletons
function showSkeletons() {
  const skeletonHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;
  listTodo.innerHTML = skeletonHTML;
  listInprogress.innerHTML = `<div class="skeleton-card"></div>`;
  listDone.innerHTML = `<div class="skeleton-card"></div>`;
  tasksTableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 30px;"><div class="skeleton-card" style="height:50px;"></div></td></tr>`;
}

function clearSkeletons() {
  listTodo.innerHTML = '';
  listInprogress.innerHTML = '';
  listDone.innerHTML = '';
  tasksTableBody.innerHTML = '';
}

function showEmptyStates() {
  const createEmptyState = (text) => `
    <div class="empty-state">
      <i class="fa-solid fa-folder-open"></i>
      <p>${text}</p>
    </div>
  `;
  listTodo.innerHTML = createEmptyState('No tasks to do.');
  listInprogress.innerHTML = createEmptyState('No tasks in progress.');
  listDone.innerHTML = createEmptyState('No completed tasks yet.');
}

// ==========================================================================
// 1. KANBAN BOARD RENDER
// ==========================================================================
function renderBoard() {
  clearSkeletons();
  
  // Filter Tasks
  let filteredTasks = [...tasksState];

  if (priorityFilter) {
    filteredTasks = filteredTasks.filter(t => t.priority === priorityFilter);
  }

  if (selectedPriorityTab !== 'all') {
    filteredTasks = filteredTasks.filter(t => t.priority === selectedPriorityTab);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filteredTasks = filteredTasks.filter(t => 
      (t.title && t.title.toLowerCase().includes(q)) || 
      (t.description && t.description.toLowerCase().includes(q))
    );
  }

  const todoTasks = filteredTasks.filter(t => t.status === 'todo');
  const inProgressTasks = filteredTasks.filter(t => t.status === 'in_progress');
  const doneTasks = filteredTasks.filter(t => t.status === 'done');

  // Set Badges
  countTodoBadge.textContent = todoTasks.length;
  countInprogressBadge.textContent = inProgressTasks.length;
  countDoneBadge.textContent = doneTasks.length;

  renderList(listTodo, todoTasks, 'todo');
  renderList(listInprogress, inProgressTasks, 'in_progress');
  renderList(listDone, doneTasks, 'done');

  updateStats();
}

function renderList(container, tasks, columnStatus) {
  container.innerHTML = '';
  
  if (tasks.length === 0) {
    const text = columnStatus === 'todo' ? 'No tasks to do' : 
                 columnStatus === 'in_progress' ? 'No tasks in progress' : 'No completed tasks';
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-regular fa-clipboard"></i>
        <p>${text}</p>
      </div>
    `;
    return;
  }

  tasks.forEach(task => {
    const card = createTaskCard(task);
    container.appendChild(card);
  });
}

function createTaskCard(task) {
  const card = document.createElement('article');
  card.className = 'task-card glass-panel';
  card.id = `card-${task.id}`;
  
  let isOverdue = false;
  let formattedDate = 'No date';
  if (task.dueDate) {
    const today = new Date();
    today.setHours(0,0,0,0);
    const due = new Date(task.dueDate);
    due.setHours(0,0,0,0);
    isOverdue = due < today && task.status !== 'done';
    
    formattedDate = new Date(task.dueDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  const priorityClass = `badge-${task.priority}`;

  card.innerHTML = `
    <div class="card-header">
      <span class="priority-badge ${priorityClass}">${task.priority}</span>
      <span class="task-date ${isOverdue ? 'overdue' : ''}" title="${isOverdue ? 'Overdue!' : 'Due Date'}">
        <i class="fa-regular fa-calendar-days"></i> ${formattedDate}
      </span>
    </div>
    <h3>${escapeHTML(task.title)}</h3>
    <p class="task-desc">${task.description ? escapeHTML(task.description) : '<i>No description provided</i>'}</p>
    <div class="card-footer">
      <span class="task-date">
        <i class="fa-regular fa-clock"></i> Created ${new Date(task.createdAt).toLocaleDateString()}
      </span>
      <div class="card-actions">
        <button class="action-btn btn-cycle" title="Move status forward" data-id="${task.id}" data-status="${task.status}">
          <i class="fa-solid fa-arrow-right-long"></i>
        </button>
        <button class="action-btn btn-edit" title="Edit Task" data-id="${task.id}">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="action-btn btn-delete" title="Delete Task" data-id="${task.id}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `;

  // Listeners
  card.querySelector('.btn-cycle').addEventListener('click', (e) => {
    e.stopPropagation();
    cycleStatus(task.id, task.status);
  });

  card.querySelector('.btn-edit').addEventListener('click', (e) => {
    e.stopPropagation();
    openEditModal(task);
  });

  card.querySelector('.btn-delete').addEventListener('click', (e) => {
    e.stopPropagation();
    deleteTask(task.id);
  });

  return card;
}

// Update Header Statistics panel
function updateStats() {
  const total = tasksState.length;
  const inProgress = tasksState.filter(t => t.status === 'in_progress').length;
  const completed = tasksState.filter(t => t.status === 'done').length;
  
  countTotal.textContent = total;
  countInProgress.textContent = inProgress;
  countCompleted.textContent = completed;

  let rate = 0;
  if (total > 0) {
    rate = Math.round((completed / total) * 100);
  }
  completionRateText.textContent = `${rate}%`;
  rateBar.style.width = `${rate}%`;
}

// ==========================================================================
// 2. DETAILED LIST (TABLE VIEW) RENDER
// ==========================================================================
function renderTasksTable() {
  tasksTableBody.innerHTML = '';
  
  // Filter Tasks
  let filteredTasks = [...tasksState];

  if (tablePriorityFilter) {
    filteredTasks = filteredTasks.filter(t => t.priority === tablePriorityFilter);
  }

  if (tableStatusFilter) {
    filteredTasks = filteredTasks.filter(t => t.status === tableStatusFilter);
  }

  if (tableSearchQuery) {
    const q = tableSearchQuery.toLowerCase();
    filteredTasks = filteredTasks.filter(t => 
      (t.title && t.title.toLowerCase().includes(q)) || 
      (t.description && t.description.toLowerCase().includes(q))
    );
  }

  if (filteredTasks.length === 0) {
    tasksTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px; color: var(--text-dimmed);">
          <i class="fa-solid fa-clipboard-list" style="font-size: 2rem; margin-bottom: 10px; display: block;"></i>
          No tasks found matching criteria.
        </td>
      </tr>
    `;
    return;
  }

  filteredTasks.forEach(task => {
    const row = document.createElement('tr');
    
    // Priority badge
    const priorityClass = `badge-${task.priority}`;
    
    // Status indicator
    const dotClass = task.status === 'todo' ? 'dot-todo' : 
                     task.status === 'in_progress' ? 'dot-inprogress' : 'dot-done';
    
    // Due Date
    let isOverdue = false;
    let formattedDate = 'No date';
    if (task.dueDate) {
      const today = new Date();
      today.setHours(0,0,0,0);
      const due = new Date(task.dueDate);
      due.setHours(0,0,0,0);
      isOverdue = due < today && task.status !== 'done';
      
      formattedDate = new Date(task.dueDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }

    row.innerHTML = `
      <td style="font-weight:600;">${escapeHTML(task.title)}</td>
      <td class="hide-mobile" style="color: var(--text-muted); max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
        ${task.description ? escapeHTML(task.description) : '<i>No description</i>'}
      </td>
      <td><span class="priority-badge ${priorityClass}">${task.priority}</span></td>
      <td>
        <span class="column-dot ${dotClass}" style="margin-right: 6px;"></span>
        ${formatStatusName(task.status)}
      </td>
      <td class="${isOverdue ? 'overdue' : ''}" style="font-size: 0.85rem; font-weight: 500;">
        ${formattedDate}
      </td>
      <td>
        <div class="card-actions">
          <button class="action-btn btn-cycle-table" title="Cycle Status" data-id="${task.id}" data-status="${task.status}">
            <i class="fa-solid fa-arrow-right-long"></i>
          </button>
          <button class="action-btn btn-edit-table" title="Edit Task" data-id="${task.id}">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="action-btn btn-delete-table" title="Delete Task" data-id="${task.id}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    `;

    // Row Actions listeners
    row.querySelector('.btn-cycle-table').addEventListener('click', () => {
      cycleStatus(task.id, task.status);
    });

    row.querySelector('.btn-edit-table').addEventListener('click', () => {
      openEditModal(task);
    });

    row.querySelector('.btn-delete-table').addEventListener('click', () => {
      deleteTask(task.id);
    });

    tasksTableBody.appendChild(row);
  });
}

// ==========================================================================
// 3. ANALYTICS VIEW RENDER
// ==========================================================================
function renderAnalytics() {
  const total = tasksState.length;
  const todo = tasksState.filter(t => t.status === 'todo').length;
  const inProgress = tasksState.filter(t => t.status === 'in_progress').length;
  const completed = tasksState.filter(t => t.status === 'done').length;

  // Percentage Circle
  let rate = 0;
  if (total > 0) {
    rate = Math.round((completed / total) * 100);
  }
  analyticsPercentage.textContent = `${rate}%`;
  
  // Conic gradient ring
  const circleContainer = document.querySelector('.completion-circle-container');
  if (circleContainer) {
    circleContainer.style.background = `radial-gradient(var(--bg-panel) 60%, transparent 61%), conic-gradient(var(--primary) 0%, var(--primary) ${rate}%, var(--border-color) ${rate}%, var(--border-color) 100%)`;
  }

  // Mini metrics totals
  analyticsCountTodo.textContent = todo;
  analyticsCountInprogress.textContent = inProgress;
  analyticsCountDone.textContent = completed;

  // Priorities Breakdown
  const high = tasksState.filter(t => t.priority === 'high').length;
  const medium = tasksState.filter(t => t.priority === 'medium').length;
  const low = tasksState.filter(t => t.priority === 'low').length;

  const getPctWidth = (val) => total > 0 ? `${(val / total) * 100}%` : '0%';

  chartBarHigh.style.width = getPctWidth(high);
  chartBarMedium.style.width = getPctWidth(medium);
  chartBarLow.style.width = getPctWidth(low);

  chartValHigh.textContent = `${high} (${total > 0 ? Math.round((high / total) * 100) : 0}%)`;
  chartValMedium.textContent = `${medium} (${total > 0 ? Math.round((medium / total) * 100) : 0}%)`;
  chartValLow.textContent = `${low} (${total > 0 ? Math.round((low / total) * 100) : 0}%)`;

  // Overdue listing in Analytics
  analyticsOverdueList.innerHTML = '';
  
  const today = new Date();
  today.setHours(0,0,0,0);
  
  const overdueTasks = tasksState.filter(task => {
    if (!task.dueDate || task.status === 'done') return false;
    const due = new Date(task.dueDate);
    due.setHours(0,0,0,0);
    return due < today;
  });

  if (overdueTasks.length === 0) {
    analyticsOverdueList.innerHTML = `
      <p class="no-overdue-msg">
        <i class="fa-solid fa-circle-check text-green"></i> 
        All tasks are on track. No overdue milestones!
      </p>
    `;
    return;
  }

  overdueTasks.forEach(task => {
    const item = document.createElement('div');
    item.className = 'alert-task-item';
    
    const formattedDate = new Date(task.dueDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });

    item.innerHTML = `
      <div class="alert-task-info">
        <h4>${escapeHTML(task.title)}</h4>
        <p>Status: ${formatStatusName(task.status)} • Priority: ${task.priority.toUpperCase()}</p>
      </div>
      <div class="alert-task-badge">
        <i class="fa-solid fa-triangle-exclamation"></i>
        Overdue (Was due ${formattedDate})
      </div>
    `;
    
    analyticsOverdueList.appendChild(item);
  });
}

// ==========================================================================
// CRUD ENDPOINT CALLS (CREATE/UPDATE/DELETE)
// ==========================================================================

// Cycle status forward
async function cycleStatus(id, currentStatus) {
  let nextStatus = 'todo';
  if (currentStatus === 'todo') nextStatus = 'in_progress';
  else if (currentStatus === 'in_progress') nextStatus = 'done';
  
  try {
    const response = await apiFetch(`${API_URL}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus })
    });

    if (!response.ok) throw new Error('Failed to update task status');
    
    // Update local state
    const index = tasksState.findIndex(t => t.id === id);
    if (index !== -1) {
      tasksState[index] = await response.json();
    }
    
    showToast(`Task moved to ${formatStatusName(nextStatus)}`, 'success');
    
    // Refresh active view
    if (activeView === 'dashboard') renderBoard();
    else if (activeView === 'tasks') renderTasksTable();
    else if (activeView === 'analytics') renderAnalytics();
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error(error);
    showToast('Failed to change task status', 'error');
  }
}

// Delete Task
async function deleteTask(id) {
  if (!confirm('Are you sure you want to delete this task?')) return;

  try {
    const response = await apiFetch(`${API_URL}/${id}`, {
      method: 'DELETE'
    });

    if (!response.ok) throw new Error('Failed to delete task');
    
    // Remove from state
    tasksState = tasksState.filter(t => t.id !== id);
    
    showToast('Task deleted successfully', 'success');
    
    // Refresh active view
    if (activeView === 'dashboard') renderBoard();
    else if (activeView === 'tasks') renderTasksTable();
    else if (activeView === 'analytics') renderAnalytics();
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error(error);
    showToast('Error deleting task', 'error');
  }
}

// Administrative Database Actions
async function resetDatabase() {
  if (!confirm('Warning: This will overwrite the current database with initial demo tasks. Continue?')) return;

  try {
    const response = await apiFetch(`${API_URL}/reset`, {
      method: 'POST'
    });

    if (!response.ok) throw new Error('Failed to reset database');
    
    const data = await response.json();
    tasksState = data.tasks;
    showToast('Database reset to demo data successfully', 'success');
    
    // Refresh
    if (activeView === 'dashboard') renderBoard();
    else if (activeView === 'tasks') renderTasksTable();
    else if (activeView === 'analytics') renderAnalytics();
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error(error);
    showToast('Error resetting database', 'error');
  }
}

async function clearDatabase() {
  if (!confirm('Warning: This will completely erase all tasks from the database. Continue?')) return;

  try {
    const response = await apiFetch(`${API_URL}/clear`, {
      method: 'POST'
    });

    if (!response.ok) throw new Error('Failed to clear database');
    
    const data = await response.json();
    tasksState = data.tasks;
    showToast('All tasks cleared from database', 'warning');
    
    // Refresh
    if (activeView === 'dashboard') renderBoard();
    else if (activeView === 'tasks') renderTasksTable();
    else if (activeView === 'analytics') renderAnalytics();
  } catch (error) {
    if (error.message === 'Unauthorized') return;
    console.error(error);
    showToast('Error clearing database', 'error');
  }
}

// Modal Form Controllers
function openAddModal(defaultStatus = 'todo') {
  modalTitle.textContent = 'Create New Task';
  taskIdInput.value = '';
  taskForm.reset();
  
  taskStatusSelect.value = defaultStatus;
  taskPrioritySelect.value = 'medium';
  
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 3);
  taskDateInput.value = defaultDate.toISOString().split('T')[0];

  taskModal.classList.add('active');
  taskTitleInput.focus();
}

function openEditModal(task) {
  modalTitle.textContent = 'Edit Task';
  taskIdInput.value = task.id;
  taskTitleInput.value = task.title;
  taskDescInput.value = task.description || '';
  taskStatusSelect.value = task.status;
  taskPrioritySelect.value = task.priority;
  taskDateInput.value = task.dueDate || '';

  taskModal.classList.add('active');
  taskTitleInput.focus();
}

function closeModal() {
  taskModal.classList.remove('active');
  taskTitleInput.parentElement.classList.remove('has-error');
}

async function handleFormSubmit(e) {
  e.preventDefault();
  
  const title = taskTitleInput.value.trim();
  const description = taskDescInput.value.trim();
  const status = taskStatusSelect.value;
  const priority = taskPrioritySelect.value;
  const dueDate = taskDateInput.value;
  const id = taskIdInput.value;

  if (!title) {
    taskTitleInput.parentElement.classList.add('has-error');
    return;
  }
  
  const payload = { title, description, status, priority, dueDate };
  
  try {
    let response;
    if (id) {
      response = await apiFetch(`${API_URL}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } else {
      response = await apiFetch(API_URL, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Server error occurred');
    }

    const savedTask = await response.json();
    
    if (id) {
      const idx = tasksState.findIndex(t => t.id === id);
      if (idx !== -1) tasksState[idx] = savedTask;
      showToast('Task updated successfully', 'success');
    } else {
      tasksState.push(savedTask);
      showToast('Task created successfully', 'success');
    }
    
    closeModal();
    
    // Refresh current view
    if (activeView === 'dashboard') renderBoard();
    else if (activeView === 'tasks') renderTasksTable();
    else if (activeView === 'analytics') renderAnalytics();
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Error saving task', 'error');
  }
}

// Auth Submit Handlers
async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const response = await fetch(`${AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Login failed');
    }

    const data = await response.json();
    token = data.token;
    userProfile = {
      name: data.user.name,
      role: data.user.role
    };

    localStorage.setItem('taskflow-token', token);
    localStorage.setItem('taskflow-profile', JSON.stringify(userProfile));

    loginForm.reset();
    loadProfile();
    showAppDashboard();
    fetchTasks();
    showToast('Logged in successfully', 'success');
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Invalid username or password', 'error');
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('register-name').value.trim();
  const username = document.getElementById('register-username').value.trim();
  const role = document.getElementById('register-role').value;
  const password = document.getElementById('register-password').value;
  const confirmPassword = document.getElementById('register-confirm-password').value;

  if (password !== confirmPassword) {
    showToast('Passwords do not match', 'error');
    return;
  }

  try {
    const response = await fetch(`${AUTH_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, username, role, password })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Registration failed');
    }

    const data = await response.json();
    token = data.token;
    userProfile = {
      name: data.user.name,
      role: data.user.role
    };

    localStorage.setItem('taskflow-token', token);
    localStorage.setItem('taskflow-profile', JSON.stringify(userProfile));

    registerForm.reset();
    loadProfile();
    showAppDashboard();
    fetchTasks();
    showToast('Account created successfully', 'success');
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Registration failed', 'error');
  }
}

function handleLogout(e) {
  if (e) e.preventDefault();
  if (!confirm('Are you sure you want to log out?')) return;
  
  token = null;
  localStorage.removeItem('taskflow-token');
  localStorage.removeItem('taskflow-profile');
  
  // Reset state
  tasksState = [];
  
  showToast('Logged out successfully', 'info');
  showAuthScreen();
}

// Setup Event Listeners
function setupEventListeners() {
  // Auth Tab Toggles
  tabLoginBtn.addEventListener('click', () => {
    tabLoginBtn.classList.add('active');
    tabRegisterBtn.classList.remove('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  });

  tabRegisterBtn.addEventListener('click', () => {
    tabRegisterBtn.classList.add('active');
    tabLoginBtn.classList.remove('active');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  });

  // Auth Submit Handlers
  loginForm.addEventListener('submit', handleLoginSubmit);
  registerForm.addEventListener('submit', handleRegisterSubmit);
  navLogout.addEventListener('click', handleLogout);

  // Password Visibility Toggle
  const toggleBtns = document.querySelectorAll('.password-toggle-btn');
  toggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      const icon = btn.querySelector('i');
      if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-solid fa-eye-slash';
      } else {
        input.type = 'password';
        icon.className = 'fa-solid fa-eye';
      }
    });
  });

  // Sidebar Navigation clicks
  navDashboard.addEventListener('click', (e) => { e.preventDefault(); switchView('dashboard'); });
  navTasks.addEventListener('click', (e) => { e.preventDefault(); switchView('tasks'); });
  navAnalytics.addEventListener('click', (e) => { e.preventDefault(); switchView('analytics'); });
  navSettings.addEventListener('click', (e) => { e.preventDefault(); switchView('settings'); });

  // Theme Toggler
  themeToggleBtn.addEventListener('click', toggleTheme);

  // Profile Form Save
  profileForm.addEventListener('submit', saveProfile);

  // Administrative Reset/Clear
  btnResetDb.addEventListener('click', resetDatabase);
  btnClearDb.addEventListener('click', clearDatabase);

  // Quick Add Button
  quickAddBtn.addEventListener('click', () => openAddModal());

  // Columns Add buttons
  addColumnTaskBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const status = btn.getAttribute('data-status');
      openAddModal(status);
    });
  });

  // Modal actions
  modalCloseBtn.addEventListener('click', closeModal);
  modalCancelBtn.addEventListener('click', closeModal);
  taskForm.addEventListener('submit', handleFormSubmit);

  taskModal.addEventListener('click', (e) => {
    if (e.target === taskModal) closeModal();
  });

  // Kanban view board filters
  let searchTimeout;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      searchQuery = e.target.value;
      renderBoard();
    }, 100);
  });

  prioritySelectFilter.addEventListener('change', (e) => {
    priorityFilter = e.target.value;
    renderBoard();
  });

  filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      filterTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      selectedPriorityTab = tab.getAttribute('data-filter');
      renderBoard();
    });
  });

  // Table view backlog filters
  let tableSearchTimeout;
  tableSearchInput.addEventListener('input', (e) => {
    clearTimeout(tableSearchTimeout);
    tableSearchTimeout = setTimeout(() => {
      tableSearchQuery = e.target.value;
      renderTasksTable();
    }, 100);
  });

  tablePriorityFilterSelect.addEventListener('change', (e) => {
    tablePriorityFilter = e.target.value;
    renderTasksTable();
  });

  tableStatusFilterSelect.addEventListener('change', (e) => {
    tableStatusFilter = e.target.value;
    renderTasksTable();
  });

  // Validate title input
  taskTitleInput.addEventListener('input', () => {
    if (taskTitleInput.value.trim()) {
      taskTitleInput.parentElement.classList.remove('has-error');
    }
  });
}

// Display Toast Notifications
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-circle-check';
  if (type === 'info') icon = 'fa-circle-info';
  else if (type === 'error') icon = 'fa-triangle-exclamation';
  else if (type === 'warning') icon = 'fa-circle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span class="toast-message">${escapeHTML(message)}</span>
  `;

  toastContainer.appendChild(toast);
  
  setTimeout(() => toast.classList.add('show'), 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// HTML Escaping Utility
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function formatStatusName(status) {
  if (status === 'todo') return 'To Do';
  if (status === 'in_progress') return 'In Progress';
  if (status === 'done') return 'Completed';
  return status;
}
