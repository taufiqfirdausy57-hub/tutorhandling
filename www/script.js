(() => {
  const STORAGE_KEY = "mytask_planner_tasks_v1";
  const THEME_KEY = "mytask_planner_theme_v1";

  // State
  let tasks = loadTasks();
  let currentFilter = "all";
  let searchQuery = "";
  let selectedTaskId = null;
  let editingTaskId = null;
  let lastDeletedTask = null;
  let eventLogs = [];

  // DOM Elements
  const taskListEl = document.getElementById("taskList");
  const emptyStateEl = document.getElementById("emptyState");
  const mainGridEl = document.querySelector(".main-grid");
  const detailsPanelEl = document.getElementById("detailsPanel");

  const statTotalEl = document.getElementById("statTotal");
  const statPendingEl = document.getElementById("statPending");
  const statCompletedEl = document.getElementById("statCompleted");
  const statPercentEl = document.getElementById("statPercent");
  const progressBarEl = document.getElementById("progressBar");

  const searchInputEl = document.getElementById("searchInput");
  const filterPills = document.querySelectorAll(".pill");

  const taskModalEl = document.getElementById("taskModal");
  const modalTitleEl = document.getElementById("modalTitle");
  const taskFormEl = document.getElementById("taskForm");
  const taskTitleInputEl = document.getElementById("taskTitleInput");
  const taskPriorityInputEl = document.getElementById("taskPriorityInput");
  const taskDueInputEl = document.getElementById("taskDueInput");
  const taskNotesInputEl = document.getElementById("taskNotesInput");
  const titleErrorEl = document.getElementById("titleError");
  const titleCharCountEl = document.getElementById("titleCharCount");
  const notesCharCountEl = document.getElementById("notesCharCount");
  const dueWarningEl = document.getElementById("dueWarning");
  const saveTaskBtnEl = document.getElementById("saveTaskBtn");

  const detailPriorityEl = document.getElementById("detailPriority");
  const detailStatusEl = document.getElementById("detailStatus");
  const detailTitleEl = document.getElementById("detailTitle");
  const detailDueEl = document.getElementById("detailDue");
  const detailNotesEl = document.getElementById("detailNotes");
  const detailToggleBtnEl = document.getElementById("detailToggleBtn");

  const inspectorDrawerEl = document.getElementById("inspectorDrawer");
  const eventLogListEl = document.getElementById("eventLogList");
  const eventCountBadgeEl = document.getElementById("eventCountBadge");
  const toastContainerEl = document.getElementById("toastContainer");

  const themeToggleBtnEl = document.getElementById("themeToggleBtn");
  const themeIconEl = document.getElementById("themeIcon");

  // Initial Seed Data
  function loadTasks() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [
      {
        id: crypto.randomUUID(),
        title: "Design Task Details Flow",
        priority: "high",
        due: getTodayOffset(1),
        notes: "Pass task ID, priority, due date, and notes cleanly to the Details panel.",
        completed: false,
      },
      {
        id: crypto.randomUUID(),
        title: "Verify Real-Time Input Validation",
        priority: "medium",
        due: getTodayOffset(2),
        notes: "Ensure inline errors appear without blocking the user flow.",
        completed: true,
      },
      {
        id: crypto.randomUUID(),
        title: "Test Dark & Light Theme Toggle",
        priority: "low",
        due: getTodayOffset(4),
        notes: "Confirm contrast and glassmorphism borders look crisp in both modes.",
        completed: false,
      },
    ];
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function getTodayOffset(days = 0) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  }

  // Live Event Inspector Logger (3-Step Reaction Cycle)
  function logEvent(trigger, listener, response) {
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    eventLogs.unshift({ time, trigger, listener, response });
    if (eventLogs.length > 40) eventLogs.pop();

    eventCountBadgeEl.textContent = eventLogs.length;
    renderLogs();
  }

  function renderLogs() {
    if (eventLogs.length === 0) {
      eventLogListEl.innerHTML = `<div class="log-empty">Interact with the app to see live event cycles here.</div>`;
      return;
    }

    eventLogListEl.innerHTML = eventLogs
      .map(
        (log) => `
      <div class="log-item">
        <div class="log-time">${log.time}</div>
        <div class="log-step"><strong>Trigger:</strong> ${escapeHtml(log.trigger)}</div>
        <div class="log-step"><strong>Listener:</strong> ${escapeHtml(log.listener)}</div>
        <div class="log-step"><strong>Response:</strong> ${escapeHtml(log.response)}</div>
      </div>`
      )
      .join("");
  }

  // Toast Notification with Optional Undo
  function showToast(message, undoCallback = null) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (undoCallback) {
      const undoBtn = document.createElement("button");
      undoBtn.textContent = "UNDO";
      undoBtn.addEventListener("click", () => {
        undoCallback();
        toast.remove();
      });
      toast.appendChild(undoBtn);
    }

    toastContainerEl.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  // Theme Setup
  const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);
  themeIconEl.textContent = savedTheme === "dark" ? "☀️" : "🌙";

  themeToggleBtnEl.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    themeIconEl.textContent = next === "dark" ? "☀️" : "🌙";
    logEvent("Tap Theme Button", "click listener", `Switched UI theme to ${next}`);
  });

  // Render Stats & Tasks
  function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    statTotalEl.textContent = total;
    statPendingEl.textContent = pending;
    statCompletedEl.textContent = completed;
    statPercentEl.textContent = `${percent}%`;
    progressBarEl.style.width = `${percent}%`;
  }

  function getFilteredTasks() {
    return tasks.filter((task) => {
      const matchesFilter =
        currentFilter === "all" ||
        (currentFilter === "pending" && !task.completed) ||
        (currentFilter === "completed" && task.completed) ||
        (currentFilter === "high" && task.priority === "high");

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        task.title.toLowerCase().includes(q) ||
        (task.notes || "").toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }

  function renderTasks() {
    updateStats();
    const visible = getFilteredTasks();

    if (visible.length === 0) {
      taskListEl.innerHTML = "";
      emptyStateEl.classList.remove("hidden");
      return;
    }

    emptyStateEl.classList.add("hidden");
    taskListEl.innerHTML = visible
      .map(
        (task) => `
      <div class="task-card ${task.completed ? "completed" : ""} ${task.id === selectedTaskId ? "selected" : ""}" data-id="${task.id}">
        <div class="task-left">
          <input type="checkbox" class="task-checkbox" ${task.completed ? "checked" : ""} aria-label="Mark task complete" />
          <div>
            <div class="task-title">${escapeHtml(task.title)}</div>
            <div class="task-meta">
              <span class="priority-badge priority-${task.priority}">${task.priority}</span>
              <span>Due: ${task.due || "No date"}</span>
            </div>
          </div>
        </div>
      </div>`
      )
      .join("");

    // Bind listeners to task cards
    taskListEl.querySelectorAll(".task-card").forEach((card) => {
      const id = card.dataset.id;
      const checkbox = card.querySelector(".task-checkbox");

      checkbox.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleTaskComplete(id);
      });

      card.addEventListener("click", () => {
        openDetails(id);
      });
    });
  }

  // Task Actions
  function toggleTaskComplete(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    renderTasks();
    if (selectedTaskId === id) openDetails(id);

    logEvent(
      "Toggle Checkbox",
      "change/click listener",
      `"${task.title}" marked as ${task.completed ? "Completed" : "Pending"}`
    );
    showToast(task.completed ? "Task completed!" : "Task moved to pending.");
  }

  function openDetails(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    selectedTaskId = id;

    detailTitleEl.textContent = task.title;
    detailDueEl.textContent = `Due: ${task.due || "No due date"}`;
    detailNotesEl.textContent = task.notes || "No additional notes.";

    detailPriorityEl.textContent = task.priority;
    detailPriorityEl.className = `priority-badge priority-${task.priority}`;

    detailStatusEl.textContent = task.completed ? "Completed" : "Pending";
    detailStatusEl.className = `status-badge status-${task.completed ? "completed" : "pending"}`;
    detailToggleBtnEl.textContent = task.completed ? "Mark Pending" : "Mark Complete";

    detailsPanelEl.classList.remove("hidden");
    mainGridEl.classList.add("has-details");
    renderTasks();

    logEvent("Tap Task Card", "click listener", `Passed data for "${task.title}" to Details panel`);
  }

  function closeDetails() {
    selectedTaskId = null;
    detailsPanelEl.classList.add("hidden");
    mainGridEl.classList.remove("has-details");
    renderTasks();
  }

  function deleteTask(id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;

    lastDeletedTask = { task: tasks[idx], index: idx };
    tasks.splice(idx, 1);
    saveTasks();

    if (selectedTaskId === id) closeDetails();
    renderTasks();

    logEvent("Tap Delete", "click listener", `Deleted "${lastDeletedTask.task.title}" (Undo ready)`);
    showToast(`Deleted "${lastDeletedTask.task.title}"`, () => {
      if (!lastDeletedTask) return;
      tasks.splice(lastDeletedTask.index, 0, lastDeletedTask.task);
      saveTasks();
      renderTasks();
      logEvent("Tap Undo", "toast click listener", `Restored "${lastDeletedTask.task.title}"`);
      lastDeletedTask = null;
    });
  }

  // Modal & Real-Time Validation
  function openModal(task = null) {
    editingTaskId = task ? task.id : null;
    modalTitleEl.textContent = task ? "Edit Task" : "New Task";

    taskTitleInputEl.value = task ? task.title : "";
    taskPriorityInputEl.value = task ? task.priority : "medium";
    taskDueInputEl.value = task ? task.due || "" : getTodayOffset(1);
    taskNotesInputEl.value = task ? task.notes || "" : "";

    validateForm();
    taskModalEl.classList.remove("hidden");
    taskTitleInputEl.focus();

    logEvent("Tap New/Edit Button", "click listener", `Opened ${task ? "Edit" : "Create"} Task modal`);
  }

  function closeModal() {
    taskModalEl.classList.add("hidden");
    editingTaskId = null;
  }

  function validateForm() {
    const title = taskTitleInputEl.value.trim();
    const notes = taskNotesInputEl.value;
    const due = taskDueInputEl.value;

    titleCharCountEl.textContent = `${taskTitleInputEl.value.length}/80`;
    notesCharCountEl.textContent = `${notes.length}/300`;

    let isValid = true;
    if (title.length === 0) {
      titleErrorEl.textContent = "Task title is required.";
      isValid = false;
    } else if (title.length < 3) {
      titleErrorEl.textContent = "Title must be at least 3 characters.";
      isValid = false;
    } else {
      titleErrorEl.textContent = "";
    }

    const today = getTodayOffset(0);
    if (due && due < today) {
      dueWarningEl.textContent = "Heads up: This date is in the past.";
    } else {
      dueWarningEl.textContent = "";
    }

    saveTaskBtnEl.disabled = !isValid;
    return isValid;
  }

  taskTitleInputEl.addEventListener("input", () => {
    validateForm();
    logEvent("Type Title", "input listener", `Validated "${taskTitleInputEl.value.trim() || "empty"}"`);
  });

  taskNotesInputEl.addEventListener("input", validateForm);
  taskDueInputEl.addEventListener("change", validateForm);

  taskFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload = {
      title: taskTitleInputEl.value.trim(),
      priority: taskPriorityInputEl.value,
      due: taskDueInputEl.value,
      notes: taskNotesInputEl.value.trim(),
    };

    if (editingTaskId) {
      const idx = tasks.findIndex((t) => t.id === editingTaskId);
      if (idx !== -1) {
        tasks[idx] = { ...tasks[idx], ...payload };
        saveTasks();
        renderTasks();
        openDetails(editingTaskId);
        logEvent("Submit Edit Form", "submit listener", `Updated "${payload.title}"`);
        showToast("Task updated!");
      }
    } else {
      const newTask = {
        id: crypto.randomUUID(),
        ...payload,
        completed: false,
      };
      tasks.unshift(newTask);
      saveTasks();
      renderTasks();
      logEvent("Submit Create Form", "submit listener", `Added "${payload.title}" to task list`);
      showToast("Task added!");
    }

    closeModal();
  });

  // Wire Remaining Controls
  document.getElementById("openCreateModalBtn").addEventListener("click", () => openModal());
  document.getElementById("emptyCreateBtn").addEventListener("click", () => openModal());
  document.getElementById("closeModalBtn").addEventListener("click", closeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
  document.getElementById("closeDetailsBtn").addEventListener("click", closeDetails);

  detailToggleBtnEl.addEventListener("click", () => {
    if (selectedTaskId) toggleTaskComplete(selectedTaskId);
  });

  document.getElementById("detailEditBtn").addEventListener("click", () => {
    const task = tasks.find((t) => t.id === selectedTaskId);
    if (task) openModal(task);
  });

  document.getElementById("detailDeleteBtn").addEventListener("click", () => {
    if (selectedTaskId) deleteTask(selectedTaskId);
  });

  searchInputEl.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderTasks();
    logEvent("Type Search", "input listener", `Filtered list by "${searchQuery || "all"}"`);
  });

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      currentFilter = pill.dataset.filter;
      renderTasks();
      logEvent("Tap Filter Pill", "click listener", `Applied "${currentFilter}" filter`);
    });
  });

  document.getElementById("toggleInspectorBtn").addEventListener("click", () => {
    inspectorDrawerEl.classList.toggle("open");
  });

  document.getElementById("closeInspectorBtn").addEventListener("click", () => {
    inspectorDrawerEl.classList.remove("open");
  });

  document.getElementById("clearLogsBtn").addEventListener("click", () => {
    eventLogs = [];
    eventCountBadgeEl.textContent = "0";
    renderLogs();
  });

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[m]));
  }

  // Initial Render
  renderTasks();
})();