/* ============================================================
   TaskFlow — Application Logic
   ============================================================
   Modules: Store, TaskManager, Theme, Sidebar, Search/Filter,
            DragDrop, Calendar, Stats, FocusMode, Pomodoro,
            Notifications, Recurring, Export, Toast
   ============================================================ */

; (function () {
  'use strict';

  /* ==========================================================
     CONSTANTS
     ========================================================== */
  const STORAGE_KEY = 'taskflow_tasks';
  const THEME_KEY = 'taskflow_theme';
  const ORDER_KEY = 'taskflow_order';
  const POMO_KEY = 'taskflow_pomo_sessions';
  const CATEGORIES = ['personal', 'work', 'health', 'learning', 'finance', 'errands'];
  const CAT_COLORS = {
    personal: '#8b5cf6', work: '#3b82f6', health: '#10b981',
    learning: '#f59e0b', finance: '#06b6d4', errands: '#ec4899'
  };
  const PRIORITY_COLORS = {
    low: '#22c55e', medium: '#f59e0b', high: '#f97316', critical: '#ef4444'
  };

  /* ==========================================================
     STORE — localStorage CRUD
     ========================================================== */
  const Store = {
    /** Get all tasks from localStorage */
    getTasks() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      } catch { return []; }
    },

    /** Save tasks array to localStorage */
    saveTasks(tasks) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    },

    /** Generate unique ID */
    newId() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    },

    /** Add a task */
    addTask(task) {
      const tasks = this.getTasks();
      task.id = this.newId();
      task.createdAt = new Date().toISOString();
      task.completed = false;
      task.completedAt = null;
      task.order = tasks.length;
      tasks.push(task);
      this.saveTasks(tasks);
      return task;
    },

    /** Update a task by id */
    updateTask(id, updates) {
      const tasks = this.getTasks();
      const idx = tasks.findIndex(t => t.id === id);
      if (idx === -1) return null;
      Object.assign(tasks[idx], updates);
      this.saveTasks(tasks);
      return tasks[idx];
    },

    /** Delete a task by id */
    deleteTask(id) {
      let tasks = this.getTasks();
      tasks = tasks.filter(t => t.id !== id);
      this.saveTasks(tasks);
    },

    /** Toggle task completion */
    toggleTask(id) {
      const tasks = this.getTasks();
      const task = tasks.find(t => t.id === id);
      if (!task) return null;
      task.completed = !task.completed;
      task.completedAt = task.completed ? new Date().toISOString() : null;
      this.saveTasks(tasks);
      return task;
    },

    /** Reorder tasks */
    reorderTasks(orderedIds) {
      const tasks = this.getTasks();
      orderedIds.forEach((id, i) => {
        const t = tasks.find(x => x.id === id);
        if (t) t.order = i;
      });
      this.saveTasks(tasks);
    },

    /** Get Pomodoro session count */
    getPomoSessions() {
      return parseInt(localStorage.getItem(POMO_KEY) || '0', 10);
    },
    incrPomoSessions() {
      const n = this.getPomoSessions() + 1;
      localStorage.setItem(POMO_KEY, n.toString());
      return n;
    }
  };

  /* ==========================================================
     HELPER — Date Utilities
     ========================================================== */
  const DateUtil = {
    /** Format date string to readable form */
    pretty(dateStr) {
      if (!dateStr) return '';
      const d = new Date(dateStr);
      const opts = { month: 'short', day: 'numeric' };
      const today = new Date();
      if (d.toDateString() === today.toDateString()) return 'Today';
      const tmrw = new Date(today); tmrw.setDate(tmrw.getDate() + 1);
      if (d.toDateString() === tmrw.toDateString()) return 'Tomorrow';
      return d.toLocaleDateString(undefined, opts);
    },

    /** Check if date string is today */
    isToday(dateStr) {
      if (!dateStr) return false;
      return new Date(dateStr).toDateString() === new Date().toDateString();
    },

    /** Check if overdue */
    isOverdue(dateStr, completed) {
      if (!dateStr || completed) return false;
      const due = new Date(dateStr);
      return due < new Date() && !this.isToday(dateStr);
    },

    /** Get YYYY-MM-DD */
    toISO(date) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    },

    /** Next recurrence date */
    nextRecurrence(dateStr, recurrence) {
      const d = new Date(dateStr);
      if (recurrence === 'daily') d.setDate(d.getDate() + 1);
      else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
      else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
      return this.toISO(d);
    }
  };

  /* ==========================================================
     TOAST — Notification Toasts
     ========================================================== */
  const Toast = {
    show(message) {
      const container = document.getElementById('toastContainer');
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => el.remove(), 3000);
    }
  };

  /* ==========================================================
     THEME — Dark / Light Toggle
     ========================================================== */
  const Theme = {
    init() {
      const saved = localStorage.getItem(THEME_KEY) || 'dark';
      this.set(saved);
      document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        this.set(current === 'dark' ? 'light' : 'dark');
      });
    },
    set(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem(THEME_KEY, theme);
      const icon = document.getElementById('themeIcon');
      const label = document.getElementById('themeLabel');
      if (theme === 'dark') {
        icon.textContent = 'light_mode';
        label.textContent = 'Light Mode';
      } else {
        icon.textContent = 'dark_mode';
        label.textContent = 'Dark Mode';
      }
    }
  };

  /* ==========================================================
     SIDEBAR — Navigation & Mobile Toggle
     ========================================================== */
  const Sidebar = {
    currentView: 'tasks',
    currentCategory: null,

    init() {
      const sidebar = document.getElementById('sidebar');
      const overlay = document.getElementById('sidebarOverlay');
      const hamburger = document.getElementById('hamburgerBtn');
      const closeBtn = document.getElementById('sidebarCloseBtn');

      hamburger.addEventListener('click', () => { sidebar.classList.add('open'); overlay.classList.add('active'); });
      closeBtn.addEventListener('click', () => this.closeMobile());
      overlay.addEventListener('click', () => this.closeMobile());

      // Nav items
      document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.preventDefault();
          this.switchView(item.dataset.view);
          this.closeMobile();
        });
      });

      // Category chips
      this.renderCategories();
    },

    closeMobile() {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebarOverlay').classList.remove('active');
    },

    switchView(view) {
      this.currentView = view;
      // Nav active state
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      document.querySelector(`.nav-item[data-view="${view}"]`)?.classList.add('active');
      // Views
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      const target = document.getElementById('view' + view.charAt(0).toUpperCase() + view.slice(1));
      if (target) target.classList.add('active');

      // Refresh the view
      if (view === 'tasks') Renderer.renderTasks();
      else if (view === 'today') Renderer.renderToday();
      else if (view === 'calendar') CalendarView.render();
      else if (view === 'stats') Stats.render();
      else if (view === 'focus') FocusMode.render();
    },

    renderCategories() {
      const container = document.getElementById('categoryFilters');
      container.innerHTML = '';
      // "All" chip
      const allChip = document.createElement('span');
      allChip.className = 'category-chip active';
      allChip.textContent = 'All';
      allChip.addEventListener('click', () => {
        this.currentCategory = null;
        container.querySelectorAll('.category-chip').forEach(c => c.classList.remove('active'));
        allChip.classList.add('active');
        this.switchView(this.currentView);
      });
      container.appendChild(allChip);

      CATEGORIES.forEach(cat => {
        const chip = document.createElement('span');
        chip.className = 'category-chip';
        chip.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
        chip.style.borderColor = CAT_COLORS[cat] + '44';
        chip.addEventListener('click', () => {
          this.currentCategory = cat;
          container.querySelectorAll('.category-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          this.switchView(this.currentView);
        });
        container.appendChild(chip);
      });
    }
  };

  /* ==========================================================
     SEARCH & FILTER
     ========================================================== */
  const SearchFilter = {
    query: '',
    priority: 'all',
    status: 'all',

    init() {
      document.getElementById('searchInput').addEventListener('input', (e) => {
        this.query = e.target.value.trim().toLowerCase();
        Sidebar.switchView(Sidebar.currentView);
      });
      document.getElementById('filterPriority').addEventListener('change', (e) => {
        this.priority = e.target.value;
        Sidebar.switchView(Sidebar.currentView);
      });
      document.getElementById('filterStatus').addEventListener('change', (e) => {
        this.status = e.target.value;
        Sidebar.switchView(Sidebar.currentView);
      });
    },

    /** Apply search + filters + category to task list */
    apply(tasks) {
      let result = tasks;

      // Category
      if (Sidebar.currentCategory) {
        result = result.filter(t => t.category === Sidebar.currentCategory);
      }

      // Search
      if (this.query) {
        result = result.filter(t =>
          (t.title || '').toLowerCase().includes(this.query) ||
          (t.description || '').toLowerCase().includes(this.query)
        );
      }

      // Priority
      if (this.priority !== 'all') {
        result = result.filter(t => t.priority === this.priority);
      }

      // Status
      if (this.status === 'pending') result = result.filter(t => !t.completed);
      else if (this.status === 'completed') result = result.filter(t => t.completed);

      return result;
    }
  };

  /* ==========================================================
     RENDERER — Build Task Cards & Lists
     ========================================================== */
  const Renderer = {
    /** Render all tasks view */
    renderTasks() {
      const tasks = Store.getTasks().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const filtered = SearchFilter.apply(tasks);
      this._renderList('taskList', 'emptyState', filtered);
      document.getElementById('taskCount').textContent = `${filtered.length} task${filtered.length !== 1 ? 's' : ''}`;
      this._updateBadges(tasks);
    },

    /** Render today view */
    renderToday() {
      const tasks = Store.getTasks().filter(t => DateUtil.isToday(t.dueDate));
      const filtered = SearchFilter.apply(tasks);
      this._renderList('todayList', 'emptyToday', filtered);
      document.getElementById('todayCount').textContent = `${filtered.length} task${filtered.length !== 1 ? 's' : ''}`;
    },

    /** Internal: render a task list into a container */
    _renderList(containerId, emptyId, tasks) {
      const container = document.getElementById(containerId);
      const empty = document.getElementById(emptyId);
      container.innerHTML = '';

      if (tasks.length === 0) {
        empty.classList.add('visible');
        return;
      }
      empty.classList.remove('visible');

      tasks.forEach((task, i) => {
        const card = this._buildCard(task);
        card.style.animationDelay = `${i * 0.04}s`;
        container.appendChild(card);
      });
    },

    /** Build a single task card element */
    _buildCard(task) {
      const card = document.createElement('div');
      card.className = `task-card priority-${task.priority}${task.completed ? ' completed' : ''}`;
      card.dataset.id = task.id;
      card.draggable = true;

      // Due date info
      let dueMeta = '';
      if (task.dueDate) {
        const overdue = DateUtil.isOverdue(task.dueDate, task.completed);
        const pretty = DateUtil.pretty(task.dueDate);
        const timeStr = task.dueTime ? ` ${task.dueTime}` : '';
        dueMeta = `<span class="task-due${overdue ? ' overdue' : ''}">
          <span class="material-icons-round">schedule</span> ${pretty}${timeStr}
        </span>`;
      }

      // Recurrence
      let recurMeta = '';
      if (task.recurrence && task.recurrence !== 'none') {
        recurMeta = `<span class="task-recurrence">
          <span class="material-icons-round">repeat</span> ${task.recurrence}
        </span>`;
      }

      card.innerHTML = `
        <div class="task-checkbox${task.completed ? ' checked' : ''}" data-id="${task.id}"></div>
        <div class="task-body">
          <div class="task-title">${this._esc(task.title)}</div>
          ${task.description ? `<div class="task-desc">${this._esc(task.description)}</div>` : ''}
          <div class="task-meta">
            <span class="task-tag tag-priority-${task.priority}">${task.priority}</span>
            <span class="task-tag tag-category" style="border-color:${CAT_COLORS[task.category] || 'var(--border)'}; color:${CAT_COLORS[task.category] || 'var(--text-2)'}">${task.category}</span>
            ${dueMeta}
            ${recurMeta}
          </div>
        </div>
        <div class="task-actions">
          <button class="task-action-btn edit-btn" data-id="${task.id}" aria-label="Edit task">
            <span class="material-icons-round">edit</span>
          </button>
          <button class="task-action-btn delete-btn" data-id="${task.id}" aria-label="Delete task">
            <span class="material-icons-round">delete_outline</span>
          </button>
        </div>
      `;

      // Event: toggle complete
      card.querySelector('.task-checkbox').addEventListener('click', () => {
        const updated = Store.toggleTask(task.id);
        if (updated && updated.completed) {
          // Handle recurring
          Recurring.handle(updated);
          Toast.show('Task completed! 🎉');
        }
        this._refreshCurrentView();
      });

      // Event: edit
      card.querySelector('.edit-btn').addEventListener('click', () => TaskModal.openEdit(task));

      // Event: delete
      card.querySelector('.delete-btn').addEventListener('click', () => {
        Store.deleteTask(task.id);
        Toast.show('Task deleted');
        this._refreshCurrentView();
      });

      // DragDrop events
      DragDrop.attach(card);

      return card;
    },

    _refreshCurrentView() {
      Sidebar.switchView(Sidebar.currentView);
    },

    _updateBadges(tasks) {
      document.getElementById('badgeAll').textContent = tasks.filter(t => !t.completed).length;
      document.getElementById('badgeToday').textContent = tasks.filter(t => DateUtil.isToday(t.dueDate) && !t.completed).length;
    },

    /** Escape HTML */
    _esc(str) {
      const el = document.createElement('span');
      el.textContent = str || '';
      return el.innerHTML;
    }
  };

  /* ==========================================================
     TASK MODAL — Add / Edit
     ========================================================== */
  const TaskModal = {
    isEditing: false,
    editId: null,

    init() {
      const overlay = document.getElementById('taskModalOverlay');
      const closeBtn = document.getElementById('taskModalClose');
      const cancelBtn = document.getElementById('taskCancelBtn');
      const form = document.getElementById('taskForm');
      const fab = document.getElementById('fabAdd');

      fab.addEventListener('click', () => this.openNew());
      closeBtn.addEventListener('click', () => this.close());
      cancelBtn.addEventListener('click', () => this.close());
      overlay.addEventListener('click', (e) => { if (e.target === overlay) this.close(); });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.save();
      });
    },

    openNew() {
      this.isEditing = false;
      this.editId = null;
      document.getElementById('taskModalTitle').textContent = 'Add New Task';
      document.getElementById('taskSaveBtn').textContent = 'Add Task';
      document.getElementById('taskForm').reset();
      document.getElementById('taskModalOverlay').classList.add('active');
    },

    openEdit(task) {
      this.isEditing = true;
      this.editId = task.id;
      document.getElementById('taskModalTitle').textContent = 'Edit Task';
      document.getElementById('taskSaveBtn').textContent = 'Save Changes';
      document.getElementById('taskTitle').value = task.title || '';
      document.getElementById('taskDesc').value = task.description || '';
      document.getElementById('taskPriority').value = task.priority || 'medium';
      document.getElementById('taskCategory').value = task.category || 'personal';
      document.getElementById('taskDueDate').value = task.dueDate || '';
      document.getElementById('taskDueTime').value = task.dueTime || '';
      document.getElementById('taskRecurrence').value = task.recurrence || 'none';
      document.getElementById('taskReminder').checked = !!task.reminder;
      document.getElementById('taskModalOverlay').classList.add('active');
    },

    close() {
      document.getElementById('taskModalOverlay').classList.remove('active');
    },

    save() {
      const data = {
        title: document.getElementById('taskTitle').value.trim(),
        description: document.getElementById('taskDesc').value.trim(),
        priority: document.getElementById('taskPriority').value,
        category: document.getElementById('taskCategory').value,
        dueDate: document.getElementById('taskDueDate').value || null,
        dueTime: document.getElementById('taskDueTime').value || null,
        recurrence: document.getElementById('taskRecurrence').value,
        reminder: document.getElementById('taskReminder').checked
      };

      if (!data.title) return;

      if (this.isEditing) {
        Store.updateTask(this.editId, data);
        Toast.show('Task updated ✏️');
      } else {
        const task = Store.addTask(data);
        // Schedule notification if reminder enabled
        if (task.reminder && task.dueDate) {
          Notifications.schedule(task);
        }
        Toast.show('Task added ✨');
      }

      this.close();
      Sidebar.switchView(Sidebar.currentView);
    }
  };

  /* ==========================================================
     DRAG & DROP
     ========================================================== */
  const DragDrop = {
    draggedId: null,

    attach(card) {
      card.addEventListener('dragstart', (e) => {
        this.draggedId = card.dataset.id;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        card.classList.add('drag-over');
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const targetId = card.dataset.id;
        if (this.draggedId && this.draggedId !== targetId) {
          this._reorder(this.draggedId, targetId);
        }
      });
    },

    _reorder(draggedId, targetId) {
      const container = document.getElementById('taskList');
      const cards = Array.from(container.querySelectorAll('.task-card'));
      const ids = cards.map(c => c.dataset.id);
      const fromIdx = ids.indexOf(draggedId);
      const toIdx = ids.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return;
      ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, draggedId);
      Store.reorderTasks(ids);
      Renderer.renderTasks();
    }
  };

  /* ==========================================================
     CALENDAR VIEW
     ========================================================== */
  const CalendarView = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),

    init() {
      document.getElementById('calPrev').addEventListener('click', () => { this.month--; if (this.month < 0) { this.month = 11; this.year--; } this.render(); });
      document.getElementById('calNext').addEventListener('click', () => { this.month++; if (this.month > 11) { this.month = 0; this.year++; } this.render(); });
    },

    render() {
      const grid = document.getElementById('calendarGrid');
      grid.innerHTML = '';
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      document.getElementById('calMonthLabel').textContent = `${monthNames[this.month]} ${this.year}`;

      // Header row
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(d => {
        const cell = document.createElement('div');
        cell.className = 'cal-header-cell';
        cell.textContent = d;
        grid.appendChild(cell);
      });

      // Days
      const firstDay = new Date(this.year, this.month, 1).getDay();
      const daysInMonth = new Date(this.year, this.month + 1, 0).getDate();
      const prevMonthDays = new Date(this.year, this.month, 0).getDate();
      const today = new Date();
      const tasks = Store.getTasks();

      // Prev month padding
      for (let i = firstDay - 1; i >= 0; i--) {
        const cell = this._createCell(prevMonthDays - i, true, null, tasks);
        grid.appendChild(cell);
      }

      // Current month
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = DateUtil.toISO(new Date(this.year, this.month, d));
        const isToday = today.getFullYear() === this.year && today.getMonth() === this.month && today.getDate() === d;
        const cell = this._createCell(d, false, dateStr, tasks, isToday);
        grid.appendChild(cell);
      }

      // Next month padding (fill to 6 rows)
      const totalCells = firstDay + daysInMonth;
      const remaining = (Math.ceil(totalCells / 7) * 7) - totalCells;
      for (let i = 1; i <= remaining; i++) {
        const cell = this._createCell(i, true, null, tasks);
        grid.appendChild(cell);
      }
    },

    _createCell(day, otherMonth, dateStr, tasks, isToday) {
      const cell = document.createElement('div');
      cell.className = `cal-cell${otherMonth ? ' other-month' : ''}${isToday ? ' today' : ''}`;

      const dayLabel = document.createElement('div');
      dayLabel.className = 'cal-day';
      dayLabel.textContent = day;
      cell.appendChild(dayLabel);

      if (dateStr) {
        const dayTasks = tasks.filter(t => t.dueDate === dateStr);
        dayTasks.slice(0, 3).forEach(t => {
          const dot = document.createElement('span');
          dot.className = 'cal-task-dot';
          dot.textContent = t.title;
          dot.style.background = (PRIORITY_COLORS[t.priority] || '#6366f1') + '22';
          dot.style.color = PRIORITY_COLORS[t.priority] || '#6366f1';
          dot.title = `${t.title} (${t.priority})`;
          cell.appendChild(dot);
        });
        if (dayTasks.length > 3) {
          const more = document.createElement('span');
          more.className = 'cal-task-dot';
          more.textContent = `+${dayTasks.length - 3} more`;
          more.style.color = 'var(--text-3)';
          cell.appendChild(more);
        }
      }

      return cell;
    }
  };

  /* ==========================================================
     STATISTICS
     ========================================================== */
  const Stats = {
    render() {
      const tasks = Store.getTasks();
      const today = new Date().toDateString();
      const completedToday = tasks.filter(t => t.completed && t.completedAt && new Date(t.completedAt).toDateString() === today).length;
      const pending = tasks.filter(t => !t.completed).length;
      const total = tasks.length;
      const productivity = total > 0 ? Math.round((tasks.filter(t => t.completed).length / total) * 100) : 0;

      document.getElementById('statCompleted').textContent = completedToday;
      document.getElementById('statPending').textContent = pending;
      document.getElementById('statTotal').textContent = total;
      document.getElementById('statProductivity').textContent = `${productivity}%`;

      // Progress bar
      document.getElementById('progressBar').style.width = `${productivity}%`;
      document.getElementById('progressLabel').textContent = `${productivity}% complete`;

      // Priority bars
      this._renderBars('priorityBars', ['low', 'medium', 'high', 'critical'], 'priority', PRIORITY_COLORS, tasks);
      // Category bars
      this._renderBars('categoryBars', CATEGORIES, 'category', CAT_COLORS, tasks);
    },

    _renderBars(containerId, keys, field, colors, tasks) {
      const container = document.getElementById(containerId);
      container.innerHTML = '';
      const max = Math.max(...keys.map(k => tasks.filter(t => t[field] === k).length), 1);

      keys.forEach(k => {
        const count = tasks.filter(t => t[field] === k).length;
        const pct = (count / max) * 100;
        const row = document.createElement('div');
        row.className = 'bar-row';
        row.innerHTML = `
          <span class="bar-label">${k}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${colors[k] || 'var(--accent)'}"></div></div>
          <span class="bar-count">${count}</span>
        `;
        container.appendChild(row);
      });
    }
  };

  /* ==========================================================
     FOCUS MODE
     ========================================================== */
  const FocusMode = {
    currentFilter: 'today',

    init() {
      document.querySelectorAll('.focus-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.focus-filter-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.currentFilter = btn.dataset.focus;
          this.render();
        });
      });
    },

    render() {
      let tasks = Store.getTasks().filter(t => !t.completed);

      if (this.currentFilter === 'today') {
        tasks = tasks.filter(t => DateUtil.isToday(t.dueDate));
      } else if (this.currentFilter === 'high') {
        tasks = tasks.filter(t => t.priority === 'high' || t.priority === 'critical');
      } else if (this.currentFilter === 'critical') {
        tasks = tasks.filter(t => t.priority === 'critical');
      }

      const container = document.getElementById('focusList');
      const empty = document.getElementById('emptyFocus');
      container.innerHTML = '';

      if (tasks.length === 0) {
        empty.classList.add('visible');
        return;
      }
      empty.classList.remove('visible');

      tasks.forEach((task, i) => {
        const card = Renderer._buildCard(task);
        card.style.animationDelay = `${i * 0.04}s`;
        container.appendChild(card);
      });
    }
  };

  /* ==========================================================
     POMODORO TIMER
     ========================================================== */
  const Pomodoro = {
    WORK_MINS: 25,
    BREAK_MINS: 5,
    isRunning: false,
    isBreak: false,
    remaining: 25 * 60, // seconds
    interval: null,
    circumference: 2 * Math.PI * 90, // ring circumference

    init() {
      document.getElementById('pomodoroOpenBtn').addEventListener('click', () => this.open());
      document.getElementById('pomodoroModalClose').addEventListener('click', () => this.closeModal());
      document.getElementById('pomodoroModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'pomodoroModalOverlay') this.closeModal(); });
      document.getElementById('pomodoroStartBtn').addEventListener('click', () => this.toggleStart());
      document.getElementById('pomodoroResetBtn').addEventListener('click', () => this.reset());

      // Add SVG gradient
      const svg = document.querySelector('.pomodoro-ring');
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      defs.innerHTML = `<linearGradient id="pomGradient" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#6366f1" />
        <stop offset="100%" stop-color="#ec4899" />
      </linearGradient>`;
      svg.prepend(defs);

      this.updateDisplay();
      document.getElementById('pomodoroSessions').textContent = Store.getPomoSessions();
    },

    open() {
      document.getElementById('pomodoroModalOverlay').classList.add('active');
    },

    closeModal() {
      document.getElementById('pomodoroModalOverlay').classList.remove('active');
    },

    toggleStart() {
      if (this.isRunning) {
        this.pause();
      } else {
        this.start();
      }
    },

    start() {
      this.isRunning = true;
      document.getElementById('pomodoroStartBtn').textContent = 'Pause';
      this.interval = setInterval(() => this.tick(), 1000);
    },

    pause() {
      this.isRunning = false;
      document.getElementById('pomodoroStartBtn').textContent = 'Resume';
      clearInterval(this.interval);
    },

    reset() {
      this.isRunning = false;
      this.isBreak = false;
      this.remaining = this.WORK_MINS * 60;
      clearInterval(this.interval);
      document.getElementById('pomodoroStartBtn').textContent = 'Start';
      document.getElementById('pomodoroLabel').textContent = 'Focus Time';
      this.updateDisplay();
    },

    tick() {
      this.remaining--;
      if (this.remaining <= 0) {
        clearInterval(this.interval);
        this.isRunning = false;

        if (!this.isBreak) {
          // Work session done
          const sessions = Store.incrPomoSessions();
          document.getElementById('pomodoroSessions').textContent = sessions;
          Toast.show('🍅 Pomodoro complete! Take a break.');
          Notifications.send('Pomodoro Complete', 'Great work! Take a 5 minute break.');
          // Switch to break
          this.isBreak = true;
          this.remaining = this.BREAK_MINS * 60;
          document.getElementById('pomodoroLabel').textContent = 'Break Time';
          document.getElementById('pomodoroStartBtn').textContent = 'Start Break';
        } else {
          // Break done
          Toast.show('Break over! Ready for another round? 💪');
          Notifications.send('Break Over', 'Time to get back to work!');
          this.isBreak = false;
          this.remaining = this.WORK_MINS * 60;
          document.getElementById('pomodoroLabel').textContent = 'Focus Time';
          document.getElementById('pomodoroStartBtn').textContent = 'Start';
        }
      }
      this.updateDisplay();
    },

    updateDisplay() {
      const mins = Math.floor(this.remaining / 60);
      const secs = this.remaining % 60;
      document.getElementById('pomodoroTime').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      // Ring progress
      const total = this.isBreak ? this.BREAK_MINS * 60 : this.WORK_MINS * 60;
      const progress = this.remaining / total;
      const offset = this.circumference * (1 - progress);
      const ring = document.getElementById('pomodoroRing');
      ring.style.strokeDasharray = this.circumference;
      ring.style.strokeDashoffset = offset;
    }
  };

  /* ==========================================================
     NOTIFICATIONS
     ========================================================== */
  const Notifications = {
    init() {
      // Request permission on page load if not granted
      if ('Notification' in window && Notification.permission === 'default') {
        // We'll request when user first enables a reminder
      }
      // Check for due reminders every minute
      setInterval(() => this.checkReminders(), 60000);
      this.checkReminders();
    },

    async requestPermission() {
      if ('Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }
    },

    send(title, body) {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '📋' });
      }
    },

    schedule(task) {
      this.requestPermission();
    },

    checkReminders() {
      const tasks = Store.getTasks();
      const now = new Date();
      tasks.forEach(task => {
        if (task.completed || !task.reminder || !task.dueDate) return;
        const dueStr = task.dueDate + (task.dueTime ? `T${task.dueTime}` : 'T09:00');
        const due = new Date(dueStr);
        const diff = due - now;
        // Notify if due within the next minute
        if (diff > 0 && diff <= 60000) {
          this.send('Task Reminder', `"${task.title}" is due now!`);
        }
        // Notify if overdue by less than a minute (just passed)
        if (diff < 0 && diff > -60000) {
          this.send('Overdue Task', `"${task.title}" is overdue!`);
        }
      });
    }
  };

  /* ==========================================================
     RECURRING TASKS
     ========================================================== */
  const Recurring = {
    /** When a recurring task is completed, create the next occurrence */
    handle(task) {
      if (!task.recurrence || task.recurrence === 'none' || !task.dueDate) return;
      const nextDate = DateUtil.nextRecurrence(task.dueDate, task.recurrence);
      Store.addTask({
        title: task.title,
        description: task.description,
        priority: task.priority,
        category: task.category,
        dueDate: nextDate,
        dueTime: task.dueTime,
        recurrence: task.recurrence,
        reminder: task.reminder
      });
      Toast.show(`Recurring task created for ${DateUtil.pretty(nextDate)} 🔄`);
    }
  };

  /* ==========================================================
     EXPORT
     ========================================================== */
  const Export = {
    init() {
      document.getElementById('exportBtn').addEventListener('click', () => this.openModal());
      document.getElementById('exportModalClose').addEventListener('click', () => this.closeModal());
      document.getElementById('exportModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'exportModalOverlay') this.closeModal(); });
      document.getElementById('exportJSON').addEventListener('click', () => this.asJSON());
      document.getElementById('exportCSV').addEventListener('click', () => this.asCSV());
    },

    openModal() {
      document.getElementById('exportModalOverlay').classList.add('active');
    },
    closeModal() {
      document.getElementById('exportModalOverlay').classList.remove('active');
    },

    asJSON() {
      const data = JSON.stringify(Store.getTasks(), null, 2);
      this._download(data, 'taskflow_tasks.json', 'application/json');
      Toast.show('Exported as JSON 📄');
      this.closeModal();
    },

    asCSV() {
      const tasks = Store.getTasks();
      const headers = ['ID', 'Title', 'Description', 'Priority', 'Category', 'Due Date', 'Due Time', 'Recurrence', 'Completed', 'Created At'];
      const rows = tasks.map(t => [
        t.id, `"${(t.title || '').replace(/"/g, '""')}"`, `"${(t.description || '').replace(/"/g, '""')}"`,
        t.priority, t.category, t.dueDate || '', t.dueTime || '', t.recurrence || 'none',
        t.completed ? 'Yes' : 'No', t.createdAt || ''
      ]);
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      this._download(csv, 'taskflow_tasks.csv', 'text/csv');
      Toast.show('Exported as CSV 📊');
      this.closeModal();
    },

    _download(content, filename, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    }
  };

  /* ==========================================================
     APP INIT
     ========================================================== */
  function init() {
    Theme.init();
    Sidebar.init();
    SearchFilter.init();
    TaskModal.init();
    CalendarView.init();
    FocusMode.init();
    Pomodoro.init();
    Notifications.init();
    Export.init();

    // Initial render
    Renderer.renderTasks();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
