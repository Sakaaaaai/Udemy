// ============================================================
// app.js - メインアプリケーションロジック (Jira-style, no emoji)
// ============================================================

// 既存講座フォルダ名
const KNOWN_COURSES = [
  'Dify × ローカルLLM', 'FastAPI', 'Go_test', 'Hono', 'MCP演習',
  'Nuxt.js', 'Pytest', 'Pytest_EN', 'ThreeJs_mid', 'Three_pack_go',
  'Vitest', 'Vitest-Pytest統合', 'Vitest-Pytest統合_EN', 'Vitest_EN',
  'autogen', 'autogen_En', 'crewai', 'crewai_En', 'go_test_En',
  'go_test_drill', 'langchain', 'langchain_En', 'vercel_ai_sdk', '演習教材',
];

// ============================================================
// App State
// ============================================================

const appState = {
  currentView: 'dashboard',
  currentCourseId: null,
  detailViewMode: 'board',
  editingCourseId: null,
  currentTicket: { courseId: null, ticketId: null },
  searchQuery: '',
  filterStatus: 'all',
  filterSort: 'name-asc',
};

// ============================================================
// Initialization
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  injectStaticIcons();
  initEventListeners();
  dragDrop.init();
  dragDrop.onStatusChange = handleTicketStatusChange;
  renderDashboard();
});

// Inject SVG icons into static elements (ones that don't re-render)
function injectStaticIcons() {
  const iconMap = {
    'nav-brand-icon': Icons.project,
    'icon-settings': Icons.settings,
    'icon-plus': Icons.plus,
    'icon-search': Icons.search,
    'icon-back': Icons.back,
    'icon-board-toggle': Icons.board,
    'icon-list-toggle': Icons.list,
    'icon-close-add': Icons.close,
    'icon-close-edit': Icons.close,
    'icon-close-ticket': Icons.close,
    'icon-close-ie': Icons.close,
    'icon-trash': Icons.trash,
    'icon-download': Icons.download,
    'icon-col-todo': Icons.statusTodo,
    'icon-col-progress': Icons.statusProgress,
    'icon-col-review': Icons.statusReview,
    'icon-col-done': Icons.statusDone,
  };

  for (const [id, svg] of Object.entries(iconMap)) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = svg;
  }

  // Status selector icons in modal
  document.querySelectorAll('.status-icon-todo').forEach(el => el.innerHTML = Icons.statusTodo);
  document.querySelectorAll('.status-icon-progress').forEach(el => el.innerHTML = Icons.statusProgress);
  document.querySelectorAll('.status-icon-review').forEach(el => el.innerHTML = Icons.statusReview);
  document.querySelectorAll('.status-icon-done').forEach(el => el.innerHTML = Icons.statusDone);
}

function initEventListeners() {
  // Header buttons
  document.getElementById('btn-add-course').addEventListener('click', () => openModal('modal-add-course'));
  document.getElementById('btn-import-export').addEventListener('click', () => {
    renderBulkImportList();
    openModal('modal-import-export');
  });

  // Add course
  document.getElementById('btn-confirm-add-course').addEventListener('click', handleAddCourse);
  document.getElementById('input-course-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAddCourse();
  });

  // Edit course
  document.getElementById('btn-confirm-edit-course').addEventListener('click', handleEditCourse);
  document.getElementById('btn-delete-course').addEventListener('click', handleDeleteCourse);
  document.getElementById('input-edit-course-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleEditCourse();
  });

  // Back
  document.getElementById('btn-back').addEventListener('click', showDashboard);

  // View toggles
  document.getElementById('toggle-board').addEventListener('click', () => setDetailViewMode('board'));
  document.getElementById('toggle-list').addEventListener('click', () => setDetailViewMode('list'));

  // Search & filter
  document.getElementById('search-input').addEventListener('input', (e) => {
    appState.searchQuery = e.target.value;
    renderCourseList();
  });
  document.getElementById('filter-status').addEventListener('change', (e) => {
    appState.filterStatus = e.target.value;
    renderCourseList();
  });
  document.getElementById('filter-sort').addEventListener('change', (e) => {
    appState.filterSort = e.target.value;
    renderCourseList();
  });

  // Close modals
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('active');
    });
  });

  // Ticket status selector
  document.querySelectorAll('#ticket-status-selector .status-selector__btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const newStatus = btn.dataset.status;
      const { courseId, ticketId } = appState.currentTicket;
      if (courseId && ticketId) {
        store.updateTicketStatus(courseId, ticketId, newStatus);
        renderTicketDetailModal(courseId, ticketId);
        renderCourseDetail(courseId);
        showToast(`ステータスを「${STATUSES[newStatus].label}」に変更しました`, 'success');
      }
    });
  });

  // Ticket priority
  document.getElementById('ticket-priority').addEventListener('change', (e) => {
    const { courseId, ticketId } = appState.currentTicket;
    if (courseId && ticketId) {
      store.updateTicketPriority(courseId, ticketId, e.target.value);
      renderCourseDetail(courseId);
    }
  });

  // Ticket notes
  document.getElementById('ticket-notes').addEventListener('blur', (e) => {
    const { courseId, ticketId } = appState.currentTicket;
    if (courseId && ticketId) {
      store.updateTicketNotes(courseId, ticketId, e.target.value);
    }
  });

  // Export
  document.getElementById('btn-export').addEventListener('click', handleExport);

  // Bulk import
  document.getElementById('btn-bulk-import').addEventListener('click', handleBulkImport);
  document.getElementById('btn-select-all-import').addEventListener('click', selectAllImport);

  // File import
  const fileDropZone = document.getElementById('file-drop-zone');
  const fileInput = document.getElementById('file-input');

  fileDropZone.addEventListener('click', () => fileInput.click());
  fileDropZone.addEventListener('dragover', (e) => { e.preventDefault(); fileDropZone.classList.add('drag-over'); });
  fileDropZone.addEventListener('dragleave', () => fileDropZone.classList.remove('drag-over'));
  fileDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    fileDropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) handleFileImport(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleFileImport(e.target.files[0]);
  });

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
  });
}

// ============================================================
// View Management
// ============================================================

function showDashboard() {
  appState.currentView = 'dashboard';
  appState.currentCourseId = null;
  document.getElementById('view-dashboard').classList.add('active');
  document.getElementById('view-detail').classList.remove('active');
  renderDashboard();
}

function showCourseDetail(courseId) {
  appState.currentView = 'detail';
  appState.currentCourseId = courseId;
  document.getElementById('view-dashboard').classList.remove('active');
  document.getElementById('view-detail').classList.add('active');
  renderCourseDetail(courseId);
}

function setDetailViewMode(mode) {
  appState.detailViewMode = mode;
  document.getElementById('toggle-board').classList.toggle('active', mode === 'board');
  document.getElementById('toggle-list').classList.toggle('active', mode === 'list');
  document.getElementById('kanban-board').style.display = mode === 'board' ? '' : 'none';
  document.getElementById('ticket-list-container').style.display = mode === 'list' ? '' : 'none';
}

// ============================================================
// Rendering - Dashboard
// ============================================================

function renderDashboard() {
  renderStats();
  renderCourseList();
}

function renderStats() {
  const stats = store.getOverallStats();
  document.getElementById('stat-total').textContent = stats.total;
  document.getElementById('stat-done').textContent = stats.completed;
  document.getElementById('stat-progress').textContent = stats.inProgress;
  document.getElementById('stat-todo').textContent = stats.notStarted;
}

function renderCourseList() {
  const container = document.getElementById('course-list');
  let courses = store.getAllCourses();

  // Filter
  if (appState.searchQuery) {
    const q = appState.searchQuery.toLowerCase();
    courses = courses.filter(c => c.name.toLowerCase().includes(q));
  }

  if (appState.filterStatus !== 'all') {
    courses = courses.filter(c => {
      const progress = store.getCourseProgress(c.id);
      switch (appState.filterStatus) {
        case 'not-started': return progress === 0;
        case 'in-progress': return progress > 0 && progress < 100;
        case 'completed': return progress === 100;
        default: return true;
      }
    });
  }

  courses = sortCourses(courses);

  if (courses.length === 0) {
    container.className = '';
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon">${Icons.project}</div>
        <div class="empty-state__title">講座がありません</div>
        <div class="empty-state__desc">
          ${store.getAllCourses().length === 0
            ? '「作成」ボタンで講座を追加するか、「データ管理」から既存講座をインポートしてください。'
            : '検索条件に一致する講座がありません。'}
        </div>
        ${store.getAllCourses().length === 0
          ? '<button class="btn btn-primary" onclick="document.getElementById(\'btn-add-course\').click()">講座を作成</button>'
          : ''}
      </div>
    `;
    return;
  }

  container.className = 'course-list';
  container.innerHTML = courses.map(course => {
    const progress = store.getCourseProgress(course.id);
    const stats = store.getCourseStats(course.id);
    const currentStep = store.getCurrentStep(course.id);
    const doneCount = stats.DONE;
    const progressFillClass = progress === 100 ? 'progress-bar__fill progress-bar__fill--done' : 'progress-bar__fill';

    let currentStepText = '';
    if (progress === 100) {
      currentStepText = '全ステップ完了';
    } else if (currentStep) {
      currentStepText = `${currentStep.name} (${STATUSES[currentStep.status].label})`;
    }

    // Status micro-badges
    let statusBadges = '';
    if (stats.IN_PROGRESS > 0) statusBadges += `<span class="micro-badge micro-badge--progress">${stats.IN_PROGRESS}</span>`;
    if (stats.IN_REVIEW > 0) statusBadges += `<span class="micro-badge micro-badge--review">${stats.IN_REVIEW}</span>`;
    if (stats.DONE > 0) statusBadges += `<span class="micro-badge micro-badge--done">${stats.DONE}</span>`;

    return `
      <div class="course-row" data-course-id="${course.id}" onclick="showCourseDetail('${course.id}')">
        <div class="course-row__type-icon">${Icons.task}</div>
        <div class="course-row__info">
          <span class="course-row__name">${escapeHtml(course.name)}</span>
          <span class="course-row__current-step">${escapeHtml(currentStepText)}</span>
        </div>
        <div class="course-row__progress">
          <div class="progress-bar"><div class="${progressFillClass}" style="width: ${progress}%"></div></div>
          <span class="progress-text">${doneCount}/10</span>
        </div>
        <div class="course-row__status">${statusBadges}</div>
        <div class="course-row__actions">
          <button class="btn-icon" onclick="event.stopPropagation(); openEditCourse('${course.id}')" title="編集">${Icons.edit}</button>
        </div>
      </div>
    `;
  }).join('');
}

function sortCourses(courses) {
  const sorted = [...courses];
  switch (appState.filterSort) {
    case 'name-asc': return sorted.sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    case 'name-desc': return sorted.sort((a, b) => b.name.localeCompare(a.name, 'ja'));
    case 'progress-asc': return sorted.sort((a, b) => store.getCourseProgress(a.id) - store.getCourseProgress(b.id));
    case 'progress-desc': return sorted.sort((a, b) => store.getCourseProgress(b.id) - store.getCourseProgress(a.id));
    case 'updated-desc': return sorted.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    case 'created-desc': return sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    default: return sorted;
  }
}

// ============================================================
// Rendering - Course Detail
// ============================================================

function renderCourseDetail(courseId) {
  const course = store.getCourse(courseId);
  if (!course) { showDashboard(); return; }

  const progress = store.getCourseProgress(courseId);
  const stats = store.getCourseStats(courseId);

  document.getElementById('detail-title').textContent = course.name;
  document.getElementById('detail-progress').textContent = `${progress}% · ${stats.DONE}/10 完了`;

  renderKanbanBoard(course);
  renderTicketList(course);
  setDetailViewMode(appState.detailViewMode);
}

function renderKanbanBoard(course) {
  STATUS_ORDER.forEach(status => {
    const cardsContainer = document.querySelector(`[data-drop-status="${status}"]`);
    const countBadge = document.querySelector(`[data-count-status="${status}"]`);
    const tickets = course.tickets.filter(t => t.status === status).sort((a, b) => a.stepId - b.stepId);

    countBadge.textContent = tickets.length;

    cardsContainer.innerHTML = tickets.map(ticket => {
      return `
        <div class="ticket-card" id="ticket-${ticket.id}" data-ticket-id="${ticket.id}">
          <div class="ticket-card__top">
            <span class="ticket-card__type-icon">${Icons.task}</span>
            <span class="ticket-card__id">STEP-${ticket.stepId}</span>
          </div>
          <div class="ticket-card__title">${escapeHtml(ticket.name)}</div>
          <div class="ticket-card__bottom">
            <span class="ticket-card__priority" title="${PRIORITIES[ticket.priority].label}">${getPriorityIcon(ticket.priority)}</span>
            <span class="ticket-card__date">${ticket.completedAt ? formatDate(ticket.completedAt) : ticket.startedAt ? formatDate(ticket.startedAt) : ''}</span>
          </div>
        </div>
      `;
    }).join('');

    cardsContainer.querySelectorAll('.ticket-card').forEach(card => {
      const ticketId = card.dataset.ticketId;
      dragDrop.makeTicketDraggable(card, course.id, ticketId);
      card.addEventListener('click', (e) => {
        if (e.defaultPrevented) return;
        openTicketDetail(course.id, ticketId);
      });
    });
  });
}

function renderTicketList(course) {
  const container = document.getElementById('ticket-list');
  container.innerHTML = course.tickets
    .sort((a, b) => a.stepId - b.stepId)
    .map(ticket => {
      const status = STATUSES[ticket.status];
      const priority = PRIORITIES[ticket.priority];
      return `
        <div class="ticket-list-item" onclick="openTicketDetail('${course.id}', '${ticket.id}')">
          <span class="ticket-list-item__type-icon">${Icons.task}</span>
          <span class="ticket-list-item__step">${ticket.stepId}</span>
          <span class="ticket-list-item__title">${escapeHtml(ticket.name)}</span>
          <span><span class="lozenge lozenge--${ticket.status}">${status.label}</span></span>
          <span class="ticket-list-item__priority">${getPriorityIcon(priority.id)} ${priority.label}</span>
          <span class="ticket-list-item__date">${ticket.startedAt ? formatDate(ticket.startedAt) : '—'}</span>
          <span class="ticket-list-item__date">${ticket.completedAt ? formatDate(ticket.completedAt) : '—'}</span>
        </div>
      `;
    }).join('');
}

// ============================================================
// Ticket Detail Modal
// ============================================================

function openTicketDetail(courseId, ticketId) {
  appState.currentTicket = { courseId, ticketId };
  renderTicketDetailModal(courseId, ticketId);
  openModal('modal-ticket-detail');
}

function renderTicketDetailModal(courseId, ticketId) {
  const ticket = store.getTicket(courseId, ticketId);
  if (!ticket) return;

  document.getElementById('ticket-modal-title').textContent = `STEP-${ticket.stepId}: ${ticket.name}`;
  document.getElementById('ticket-detail-desc').textContent = ticket.description;
  document.getElementById('ticket-priority').value = ticket.priority;
  document.getElementById('ticket-notes').value = ticket.notes || '';
  document.getElementById('ticket-started-at').textContent = ticket.startedAt ? formatDate(ticket.startedAt) : '—';
  document.getElementById('ticket-completed-at').textContent = ticket.completedAt ? formatDate(ticket.completedAt) : '—';
  document.getElementById('ticket-created-at').textContent = formatDate(ticket.createdAt);
  document.getElementById('ticket-updated-at').textContent = formatDate(ticket.updatedAt);

  document.querySelectorAll('#ticket-status-selector .status-selector__btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === ticket.status);
  });
}

// ============================================================
// Course CRUD
// ============================================================

function handleAddCourse() {
  const input = document.getElementById('input-course-name');
  const name = input.value.trim();
  if (!name) { showToast('講座名を入力してください', 'error'); input.focus(); return; }

  const existing = store.getAllCourses().find(c => c.name === name);
  if (existing) { showToast('同じ名前の講座が既に存在します', 'error'); return; }

  store.createCourse(name);
  input.value = '';
  closeModal('modal-add-course');
  renderDashboard();
  showToast(`「${name}」を追加しました`, 'success');
}

function openEditCourse(courseId) {
  const course = store.getCourse(courseId);
  if (!course) return;
  appState.editingCourseId = courseId;
  document.getElementById('input-edit-course-name').value = course.name;
  openModal('modal-edit-course');
}

function handleEditCourse() {
  const input = document.getElementById('input-edit-course-name');
  const name = input.value.trim();
  if (!name) { showToast('講座名を入力してください', 'error'); input.focus(); return; }

  store.updateCourseName(appState.editingCourseId, name);
  closeModal('modal-edit-course');
  renderDashboard();
  if (appState.currentView === 'detail') renderCourseDetail(appState.currentCourseId);
  showToast('講座名を更新しました', 'success');
}

function handleDeleteCourse() {
  const course = store.getCourse(appState.editingCourseId);
  if (!course) return;
  if (confirm(`「${course.name}」を削除しますか？\nこの操作は取り消せません。`)) {
    store.deleteCourse(appState.editingCourseId);
    closeModal('modal-edit-course');
    showDashboard();
    showToast(`「${course.name}」を削除しました`, 'info');
  }
}

// ============================================================
// Ticket Status Change (D&D callback)
// ============================================================

function handleTicketStatusChange(courseId, ticketId, newStatus) {
  renderCourseDetail(courseId);
  renderStats();
  showToast(`ステータスを「${STATUSES[newStatus].label}」に変更しました`, 'success');
}

// ============================================================
// Import / Export
// ============================================================

function handleExport() {
  const json = store.exportJSON();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `udemy-progress-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('データをエクスポートしました', 'success');
}

function handleFileImport(file) {
  if (!file.name.endsWith('.json')) { showToast('JSONファイルを選択してください', 'error'); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    if (confirm('現在のデータをインポートしたデータで上書きしますか？')) {
      const result = store.importJSON(e.target.result);
      if (result.success) {
        renderDashboard();
        closeModal('modal-import-export');
        showToast(`${result.count}件の講座をインポートしました`, 'success');
      } else {
        showToast(`インポートエラー: ${result.error}`, 'error');
      }
    }
  };
  reader.readAsText(file);
}

function renderBulkImportList() {
  const container = document.getElementById('bulk-import-list');
  const existingNames = new Set(store.getAllCourses().map(c => c.name));

  container.innerHTML = KNOWN_COURSES.map(name => {
    const exists = existingNames.has(name);
    return `
      <label class="bulk-import-item ${exists ? 'bulk-import-item--exists' : ''}">
        <input type="checkbox" value="${escapeHtml(name)}" ${exists ? 'disabled' : ''}>
        <span>${escapeHtml(name)}</span>
        ${exists ? '<span style="font-size:0.714rem; color:var(--text-subtlest)">(追加済み)</span>' : ''}
      </label>
    `;
  }).join('');
}

function selectAllImport() {
  const checkboxes = document.querySelectorAll('#bulk-import-list input[type="checkbox"]:not(:disabled)');
  const allChecked = Array.from(checkboxes).every(cb => cb.checked);
  checkboxes.forEach(cb => { cb.checked = !allChecked; });
}

function handleBulkImport() {
  const checkboxes = document.querySelectorAll('#bulk-import-list input[type="checkbox"]:checked');
  const names = Array.from(checkboxes).map(cb => cb.value);
  if (names.length === 0) { showToast('インポートする講座を選択してください', 'error'); return; }
  const created = store.bulkCreateCourses(names);
  closeModal('modal-import-export');
  renderDashboard();
  showToast(`${created}件の講座をインポートしました`, 'success');
}

// ============================================================
// Modal Utils
// ============================================================

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  modal.classList.add('active');
  const firstInput = modal.querySelector('input:not([type="file"]):not([type="checkbox"]), textarea');
  if (firstInput) setTimeout(() => firstInput.focus(), 100);
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

// ============================================================
// Toast Notifications
// ============================================================

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;

  const iconHtml = type === 'success' ? Icons.check
    : type === 'error' ? Icons.warning
    : Icons.info;

  toast.innerHTML = `
    <span class="toast__icon">${iconHtml}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 250);
  }, 3000);
}

// ============================================================
// Utils
// ============================================================

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
