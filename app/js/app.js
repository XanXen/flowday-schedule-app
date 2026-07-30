(function () {
  "use strict";

  var config = window.SCHEDULE_APP_CONFIG;
  var data = window.ScheduleData;

  var state = {
    view: "today",
    taskFilter: "open",
    itemType: "task",
    tasks: [],
    events: [],
    projects: [],
    mode: null,
    scheduleTaskId: null,
    scheduleSlots: [],
    selectedSlotIndex: 0,
  };

  var dom = {};

  var icons = {
    spark:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.25 4.25L17.5 8.5l-4.25 1.25L12 14l-1.25-4.25L6.5 8.5l4.25-1.25L12 3Z"/><path d="m18.5 14 .7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z"/></svg>',
    plus:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    clock:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    calendar:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.75v3M17 3.75v3M4 9.25h16"/><rect x="3.5" y="5.25" width="17" height="15.25" rx="3"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-8"/></svg>',
    edit:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5 4 4M5 19l3.3-.7L19 7.6 16.4 5 5.7 15.7 5 19Z"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4.75h6V7M7.5 7l.75 12h7.5l.75-12M10 10.5v5M14 10.5v5"/></svg>',
    wand:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 19.5 10-10M13 5l.7 2.3L16 8l-2.3.7L13 11l-.7-2.3L10 8l2.3-.7L13 5ZM18.5 13l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z"/></svg>',
    inbox:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-1.5 14h-13L4 5Z"/><path d="M4.75 14h4l1.25 2h4l1.25-2h4"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"/></svg>',
    unschedule:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.75v3M17 3.75v3M4 9.25h16"/><rect x="3.5" y="5.25" width="17" height="15.25" rx="3"/><path d="m9 13 6 4M15 13l-6 4"/></svg>',
    dots:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r=".75" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r=".75" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r=".75" fill="currentColor" stroke="none"/></svg>',
    alert:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3.75 19h16.5L12 4Z"/><path d="M12 9v4.5M12 16.75h.01"/></svg>',
    list:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 7 1.5 1.5L9 6M12 7h7M5 13l1.5 1.5L9 12M12 13h7M5 19l1.5 1.5L9 18M12 19h7"/></svg>',
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateKey(value) {
    var date = value instanceof Date ? value : new Date(value);
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join(
      "-",
    );
  }

  function dateInputValue(value) {
    return value ? dateKey(value) : "";
  }

  function timeInputValue(value) {
    if (!value) return "";
    var date = new Date(value);
    return pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function combineLocalDateTime(dateValue, timeValue) {
    if (!dateValue) return null;
    var parts = dateValue.split("-").map(Number);
    var time = (timeValue || "18:00").split(":").map(Number);
    return new Date(
      parts[0],
      parts[1] - 1,
      parts[2],
      time[0],
      time[1],
      0,
      0,
    ).toISOString();
  }

  function isToday(value) {
    return value && dateKey(value) === dateKey(new Date());
  }

  function isTomorrow(value) {
    if (!value) return false;
    var tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return dateKey(value) === dateKey(tomorrow);
  }

  function formatTime(value) {
    if (!value) return "未安排";
    return new Intl.DateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(value));
  }

  function formatDate(value) {
    if (!value) return "未设置";
    var date = new Date(value);
    if (isToday(date)) return "今天";
    if (isTomorrow(date)) return "明天";
    return new Intl.DateTimeFormat("zh-CN", {
      month: "numeric",
      day: "numeric",
    }).format(date);
  }

  function formatDeadline(value) {
    if (!value) return "无 Deadline";
    return formatDate(value) + " " + formatTime(value);
  }

  function formatTodayHeading() {
    return new Intl.DateTimeFormat("zh-CN", {
      month: "long",
      day: "numeric",
      weekday: "long",
    }).format(new Date());
  }

  function formatMonthHeading() {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "long",
    }).format(new Date());
  }

  function priorityInfo(priority) {
    var map = {
      3: { label: "高优先级", className: "priority-high" },
      2: { label: "中优先级", className: "priority-medium" },
      1: { label: "低优先级", className: "priority-low" },
    };
    return map[Number(priority)] || map[2];
  }

  function projectFor(task) {
    return state.projects.find(function (project) {
      return project.id === task.project_id;
    });
  }

  function sortTasks(tasks) {
    return tasks.slice().sort(function (a, b) {
      if (a.status !== b.status) return a.status === "todo" ? -1 : 1;
      if (Number(a.priority) !== Number(b.priority)) {
        return Number(b.priority) - Number(a.priority);
      }
      var deadlineA = a.deadline_at ? new Date(a.deadline_at).getTime() : Infinity;
      var deadlineB = b.deadline_at ? new Date(b.deadline_at).getTime() : Infinity;
      if (deadlineA !== deadlineB) return deadlineA - deadlineB;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });
  }

  function todayAgenda() {
    var events = state.events
      .filter(function (event) {
        return isToday(event.start_at);
      })
      .map(function (event) {
        return {
          kind: "event",
          id: event.id,
          title: event.title,
          notes: event.notes,
          start: event.start_at,
          end: event.end_at,
          source: event,
        };
      });

    var tasks = state.tasks
      .filter(function (task) {
        return task.scheduled_start && isToday(task.scheduled_start);
      })
      .map(function (task) {
        return {
          kind: "task",
          id: task.id,
          title: task.title,
          notes: task.notes,
          start: task.scheduled_start,
          end: task.scheduled_end,
          source: task,
        };
      });

    return events.concat(tasks).sort(function (a, b) {
      return new Date(a.start).getTime() - new Date(b.start).getTime();
    });
  }

  function getNextTask() {
    var open = state.tasks.filter(function (task) {
      return task.status === "todo";
    });
    var now = Date.now();

    var futureScheduled = open
      .filter(function (task) {
        return (
          task.scheduled_start &&
          isToday(task.scheduled_start) &&
          new Date(task.scheduled_end || task.scheduled_start).getTime() >= now
        );
      })
      .sort(function (a, b) {
        return new Date(a.scheduled_start) - new Date(b.scheduled_start);
      });

    if (futureScheduled.length) return futureScheduled[0];

    var todayScheduled = open
      .filter(function (task) {
        return task.scheduled_start && isToday(task.scheduled_start);
      })
      .sort(function (a, b) {
        return new Date(a.scheduled_start) - new Date(b.scheduled_start);
      });

    if (todayScheduled.length) return todayScheduled[0];

    return sortTasks(
      open.filter(function (task) {
        return !task.scheduled_start;
      }),
    )[0];
  }

  function deadlineStatus(task) {
    if (!task.deadline_at || task.status === "done") {
      return { className: "", label: "" };
    }
    var deadline = new Date(task.deadline_at);
    if (deadline.getTime() < Date.now()) {
      return { className: "is-overdue", label: "已逾期" };
    }
    if (isToday(deadline)) {
      return { className: "", label: "今天截止" };
    }
    if (isTomorrow(deadline)) {
      return { className: "", label: "明天截止" };
    }
    return { className: "", label: "" };
  }

  function priorityBadge(task) {
    var info = priorityInfo(task.priority);
    return (
      '<span class="priority-badge ' +
      info.className +
      '">' +
      info.label +
      "</span>"
    );
  }

  function projectBadge(task) {
    var project = projectFor(task);
    return project
      ? '<span class="project-badge">' + escapeHtml(project.name) + "</span>"
      : "";
  }

  function taskMeta(task) {
    var pieces = [
      '<span class="meta-item">' +
        icons.clock +
        escapeHtml(task.estimated_minutes) +
        " 分钟</span>",
    ];

    if (task.deadline_at) {
      pieces.push(
        '<span class="meta-item">' +
          icons.calendar +
          "Deadline " +
          escapeHtml(formatDeadline(task.deadline_at)) +
          "</span>",
      );
    }
    return pieces.join("");
  }

  function renderFocusCard() {
    var task = getNextTask();

    if (!task) {
      return (
        '<section class="card focus-card">' +
        '<div class="focus-copy">' +
        '<span class="section-kicker">' +
        icons.spark +
        "下一项</span>" +
        "<h2>今天的任务已经清空</h2>" +
        "<p>可以记录新的跟进事项，或提前安排明天的重点。</p>" +
        "</div>" +
        '<div class="focus-actions">' +
        '<button class="button button-primary" type="button" data-action="open-new-task">' +
        icons.plus +
        "新建任务</button>" +
        "</div></section>"
      );
    }

    var scheduleCopy = task.scheduled_start
      ? formatTime(task.scheduled_start) + "–" + formatTime(task.scheduled_end)
      : "尚未安排时间";
    var action = task.scheduled_start
      ? '<button class="button button-primary" type="button" data-action="toggle-task" data-id="' +
        escapeHtml(task.id) +
        '">' +
        icons.check +
        "标记完成</button>"
      : '<button class="button button-primary" type="button" data-action="schedule-task" data-id="' +
        escapeHtml(task.id) +
        '">' +
        icons.wand +
        "智能排期</button>";

    return (
      '<section class="card focus-card">' +
      '<div class="focus-copy">' +
      '<span class="section-kicker">' +
      icons.spark +
      "下一项</span>" +
      "<h2>" +
      escapeHtml(task.title) +
      "</h2>" +
      (task.notes ? "<p>" + escapeHtml(task.notes) + "</p>" : "") +
      '<div class="meta-row">' +
      priorityBadge(task) +
      projectBadge(task) +
      '<span class="meta-item">' +
      icons.clock +
      escapeHtml(scheduleCopy) +
      "</span>" +
      taskMeta(task) +
      "</div></div>" +
      '<div class="focus-actions">' +
      '<button class="button button-secondary" type="button" data-action="edit-task" data-id="' +
      escapeHtml(task.id) +
      '">' +
      icons.edit +
      "编辑</button>" +
      action +
      "</div></section>"
    );
  }

  function renderAgenda() {
    var agenda = todayAgenda();
    if (!agenda.length) {
      return (
        '<div class="empty-state">' +
        '<span class="empty-state-icon">' +
        icons.calendar +
        "</span>" +
        "<h3>今天还没有安排</h3>" +
        "<p>先新建固定日程，或把任务安排进今天的空档。</p>" +
        '<button class="button button-secondary" type="button" data-action="open-new-event">' +
        icons.plus +
        "新建日程</button></div>"
      );
    }

    return (
      '<div class="agenda-list">' +
      agenda
        .map(function (item) {
          var isEvent = item.kind === "event";
          var subtitle = item.notes || (isEvent ? "固定日程" : "任务时间块");
          var actionName = isEvent ? "edit-event" : "edit-task";
          return (
            '<article class="agenda-item ' +
            (isEvent ? "is-event" : "is-task") +
            (!isEvent && item.source.status === "done" ? " is-done" : "") +
            '">' +
            '<time class="agenda-time">' +
            escapeHtml(formatTime(item.start)) +
            "<span>" +
            escapeHtml(formatTime(item.end)) +
            "</span></time>" +
            '<div class="agenda-rail"><span class="agenda-dot"></span></div>' +
            '<div class="agenda-content">' +
            '<p class="agenda-title">' +
            escapeHtml(item.title) +
            "</p>" +
            '<p class="agenda-subtitle">' +
            escapeHtml(subtitle) +
            "</p>" +
            '<button class="agenda-menu-button" type="button" title="编辑" aria-label="编辑' +
            escapeHtml(item.title) +
            '" data-action="' +
            actionName +
            '" data-id="' +
            escapeHtml(item.id) +
            '">' +
            icons.dots +
            "</button></div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderMiniInbox() {
    var tasks = sortTasks(
      state.tasks.filter(function (task) {
        return task.status === "todo" && !task.scheduled_start;
      }),
    ).slice(0, 4);

    if (!tasks.length) {
      return (
        '<div class="empty-compact">' +
        icons.check +
        "<p>所有待办都已安排</p></div>"
      );
    }

    return (
      '<div class="mini-list">' +
      tasks
        .map(function (task) {
          return (
            '<div class="mini-row">' +
            '<button class="task-check" type="button" aria-label="完成' +
            escapeHtml(task.title) +
            '" data-action="toggle-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            icons.check +
            "</button>" +
            "<div><p class=\"mini-title\">" +
            escapeHtml(task.title) +
            '</p><div class="mini-meta">' +
            escapeHtml(priorityInfo(task.priority).label) +
            " · " +
            escapeHtml(task.estimated_minutes) +
            " 分钟</div></div>" +
            '<button class="row-action is-primary" type="button" title="智能排期" aria-label="为' +
            escapeHtml(task.title) +
            '智能排期" data-action="schedule-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            icons.wand +
            "</button></div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderRisks() {
    var tasks = state.tasks
      .filter(function (task) {
        if (task.status === "done" || !task.deadline_at) return false;
        var deadline = new Date(task.deadline_at);
        var twoDays = Date.now() + 2 * 24 * 60 * 60 * 1000;
        return deadline.getTime() <= twoDays;
      })
      .sort(function (a, b) {
        return new Date(a.deadline_at) - new Date(b.deadline_at);
      })
      .slice(0, 4);

    if (!tasks.length) {
      return (
        '<div class="empty-compact">' +
        icons.check +
        "<p>近期没有 Deadline 风险</p></div>"
      );
    }

    return (
      '<div class="risk-list">' +
      tasks
        .map(function (task) {
          var status = deadlineStatus(task);
          return (
            '<button class="risk-row ' +
            status.className +
            '" type="button" data-action="edit-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            '<span class="risk-mark"></span>' +
            '<span class="risk-copy"><strong>' +
            escapeHtml(task.title) +
            "</strong><span>" +
            escapeHtml(status.label || "截止 " + formatDate(task.deadline_at)) +
            "</span></span>" +
            '<span class="deadline-badge ' +
            status.className +
            '">' +
            escapeHtml(formatTime(task.deadline_at)) +
            "</span></button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderToday() {
    var unscheduledCount = state.tasks.filter(function (task) {
      return task.status === "todo" && !task.scheduled_start;
    }).length;
    var agendaCount = todayAgenda().length;

    dom.viewRoot.innerHTML =
      '<div class="page-stack">' +
      renderFocusCard() +
      '<section class="card quick-actions-card">' +
      '<div class="quick-copy"><span class="quick-icon">' +
      icons.inbox +
      "</span><div><strong>快速收集，再安排时间</strong><p>" +
      unscheduledCount +
      " 个任务等待安排；固定会议会自动占用空档。</p></div></div>" +
      '<div class="quick-action-buttons">' +
      '<button class="button button-secondary" type="button" data-action="open-new-task">' +
      icons.plus +
      "记录任务</button>" +
      '<button class="button button-primary" type="button" data-action="auto-schedule">' +
      icons.wand +
      "安排最高优先级</button>" +
      "</div></section>" +
      '<div class="dashboard-grid">' +
      '<section class="card"><header class="card-header"><div><h2>今日时间轴</h2><p>' +
      formatTodayHeading() +
      " · " +
      agendaCount +
      " 项安排</p></div>" +
      '<button class="header-action" type="button" data-action="open-new-event">+ 固定日程</button>' +
      "</header>" +
      renderAgenda() +
      "</section>" +
      '<aside class="side-stack">' +
      '<section class="card"><header class="card-header"><div><h3>Deadline 风险</h3><p>未来 48 小时</p></div></header>' +
      renderRisks() +
      "</section>" +
      '<section class="card"><header class="card-header"><div><h3>待安排任务</h3><p>按优先级排序</p></div>' +
      '<button class="header-action" type="button" data-action="go-tasks">查看全部</button></header>' +
      renderMiniInbox() +
      "</section></aside></div></div>";
  }

  function filteredTasks() {
    return sortTasks(
      state.tasks.filter(function (task) {
        if (state.taskFilter === "unscheduled") {
          return task.status === "todo" && !task.scheduled_start;
        }
        if (state.taskFilter === "scheduled") {
          return task.status === "todo" && Boolean(task.scheduled_start);
        }
        if (state.taskFilter === "done") {
          return task.status === "done";
        }
        return task.status === "todo";
      }),
    );
  }

  function taskStatusBadge(task) {
    if (task.status === "done") {
      return '<span class="status-badge is-done">已完成</span>';
    }
    if (task.scheduled_start) {
      return '<span class="status-badge is-scheduled">已排期</span>';
    }
    return '<span class="status-badge">待安排</span>';
  }

  function renderTaskRows() {
    var tasks = filteredTasks();
    if (!tasks.length) {
      return (
        '<div class="empty-state">' +
        '<span class="empty-state-icon">' +
        icons.inbox +
        "</span>" +
        "<h3>这个分类里还没有任务</h3>" +
        "<p>快速记录一个跟进事项，再让规则排期把它放进今天的空档。</p>" +
        '<button class="button button-primary" type="button" data-action="open-new-task">' +
        icons.plus +
        "新建任务</button></div>"
      );
    }

    return (
      '<div class="task-list">' +
      tasks
        .map(function (task) {
          var due = deadlineStatus(task);
          var action = task.scheduled_start
            ? '<button class="row-action" type="button" title="取消当前排期" aria-label="取消' +
              escapeHtml(task.title) +
              '的当前排期" data-action="unplan-task" data-id="' +
              escapeHtml(task.id) +
              '">' +
              icons.unschedule +
              "</button>"
            : '<button class="row-action is-primary" type="button" title="智能排期" aria-label="为' +
              escapeHtml(task.title) +
              '智能排期" data-action="schedule-task" data-id="' +
              escapeHtml(task.id) +
              '">' +
              icons.wand +
              "</button>";

          return (
            '<article class="task-row ' +
            (task.status === "done" ? "is-done" : "") +
            '">' +
            '<button class="task-check ' +
            (task.status === "done" ? "is-done" : "") +
            '" type="button" aria-label="' +
            (task.status === "done" ? "重新打开" : "完成") +
            escapeHtml(task.title) +
            '" data-action="toggle-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            icons.check +
            "</button>" +
            '<span class="priority-line priority-' +
            escapeHtml(task.priority) +
            '"></span>' +
            '<div class="task-row-main"><p class="task-row-title">' +
            escapeHtml(task.title) +
            '</p><div class="task-row-meta"><span>' +
            icons.clock +
            escapeHtml(task.estimated_minutes) +
            " 分钟</span><span>" +
            icons.calendar +
            escapeHtml(formatDeadline(task.deadline_at)) +
            "</span>" +
            (task.scheduled_start
              ? "<span>" +
                icons.arrow +
                escapeHtml(
                  formatDate(task.scheduled_start) +
                    " " +
                    formatTime(task.scheduled_start) +
                    "–" +
                    formatTime(task.scheduled_end),
                ) +
                "</span>"
              : "") +
            "</div></div>" +
            '<div class="task-row-status">' +
            taskStatusBadge(task) +
            (due.label
              ? '<span class="deadline-badge ' +
                due.className +
                '">' +
                escapeHtml(due.label) +
                "</span>"
              : "") +
            "</div>" +
            '<div class="task-row-actions">' +
            (task.status === "todo" ? action : "") +
            '<button class="row-action" type="button" title="编辑" aria-label="编辑' +
            escapeHtml(task.title) +
            '" data-action="edit-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            icons.edit +
            "</button>" +
            '<button class="row-action is-danger" type="button" title="删除" aria-label="删除' +
            escapeHtml(task.title) +
            '" data-action="delete-task" data-id="' +
            escapeHtml(task.id) +
            '">' +
            icons.trash +
            "</button></div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderTasks() {
    var openCount = state.tasks.filter(function (task) {
      return task.status === "todo";
    }).length;

    dom.viewRoot.innerHTML =
      '<div class="page-stack">' +
      '<section class="page-intro"><div><h2>从收集到执行，只差一个时间段</h2><p>先记录任务，再按优先级和今日空档安排；所有建议都由你确认。</p></div>' +
      '<button class="button button-primary" type="button" data-action="open-new-task">' +
      icons.plus +
      "新建任务</button></section>" +
      '<section class="card task-box-card">' +
      '<div class="task-toolbar"><div class="filter-tabs" role="tablist" aria-label="任务筛选">' +
      filterButton("open", "全部待办") +
      filterButton("unscheduled", "待安排") +
      filterButton("scheduled", "已排期") +
      filterButton("done", "已完成") +
      '</div><span class="toolbar-summary">' +
      openCount +
      " 个未完成任务</span></div>" +
      renderTaskRows() +
      "</section></div>";
  }

  function filterButton(value, label) {
    return (
      '<button class="filter-tab ' +
      (state.taskFilter === value ? "is-active" : "") +
      '" type="button" role="tab" aria-selected="' +
      (state.taskFilter === value ? "true" : "false") +
      '" data-action="filter-tasks" data-filter="' +
      value +
      '">' +
      label +
      "</button>"
    );
  }

  function startOfWeek(date) {
    var start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    return start;
  }

  function weekItemsFor(date) {
    var key = dateKey(date);
    var items = [];

    state.events.forEach(function (event) {
      if (dateKey(event.start_at) === key) {
        items.push({
          kind: "event",
          title: event.title,
          start: event.start_at,
        });
      }
    });
    state.tasks.forEach(function (task) {
      if (task.scheduled_start && dateKey(task.scheduled_start) === key) {
        items.push({
          kind: "task",
          title: task.title,
          start: task.scheduled_start,
        });
      }
    });

    return items.sort(function (a, b) {
      return new Date(a.start) - new Date(b.start);
    });
  }

  function renderWeek() {
    var start = startOfWeek(new Date());
    var weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
    var columns = [];

    for (var index = 0; index < 7; index += 1) {
      var day = new Date(start);
      day.setDate(start.getDate() + index);
      var items = weekItemsFor(day);
      columns.push(
        '<div class="week-day ' +
          (isToday(day) ? "is-today" : "") +
          '"><div class="week-day-head"><span>' +
          weekdays[index] +
          "</span><strong>" +
          day.getDate() +
          "</strong></div>" +
          (items.length
            ? items
                .slice(0, 4)
                .map(function (item) {
                  return (
                    '<div class="week-preview-item ' +
                    (item.kind === "event" ? "is-event" : "") +
                    '"><strong>' +
                    escapeHtml(item.title) +
                    "</strong><span>" +
                    escapeHtml(formatTime(item.start)) +
                    "</span></div>"
                  );
                })
                .join("")
            : '<div class="empty-compact"><p>暂无安排</p></div>') +
          "</div>",
      );
    }

    dom.viewRoot.innerHTML =
      '<div class="page-stack">' +
      '<div class="planned-banner"><span class="planned-banner-icon">' +
      icons.calendar +
      "</span><div><strong>周视图为只读预览</strong><p>拖拽调整、跨天排期和复杂冲突修复将在下一步实现。</p></div></div>" +
      '<section class="card week-shell"><header class="card-header"><div><h2>本周概览</h2><p>' +
      escapeHtml(formatMonthHeading()) +
      "</p></div>" +
      '<button class="header-action" type="button" data-action="go-today">返回今天</button></header>' +
      '<div class="week-grid">' +
      columns.join("") +
      "</div></section></div>";
  }

  function updateChrome() {
    var labels = {
      today: { title: "今日工作台", eyebrow: formatTodayHeading() },
      tasks: { title: "任务箱", eyebrow: "个人项目待办" },
      week: { title: "周视图", eyebrow: "只读预览 · 规划中" },
    };
    var current = labels[state.view];
    dom.pageTitle.textContent = current.title;
    dom.pageEyebrow.textContent = current.eyebrow;
    document.title = current.title + " · Flowday";

    document.querySelectorAll("[data-view]").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.view === state.view);
      if (button.closest(".sidebar")) {
        button.setAttribute(
          "aria-current",
          button.dataset.view === state.view ? "page" : "false",
        );
      }
    });

    var openCount = state.tasks.filter(function (task) {
      return task.status === "todo";
    }).length;
    dom.sidebarTaskCount.textContent = String(openCount);

    var currentMode = data.getMode();
    state.mode = currentMode;
    dom.storageModeLabel.textContent = currentMode.label;
    dom.storageModeDetail.textContent = currentMode.detail;
    document.querySelectorAll(".data-mode-chip span:last-child").forEach(function (node) {
      node.textContent = currentMode.label;
    });
    document.querySelectorAll(".mode-dot").forEach(function (node) {
      node.classList.toggle("is-remote", currentMode.type === "remote");
    });
  }

  function render() {
    updateChrome();
    if (state.view === "tasks") renderTasks();
    else if (state.view === "week") renderWeek();
    else renderToday();
  }

  async function refreshData() {
    var result = await Promise.all([
      data.listTasks(),
      data.listEvents(),
      data.listProjects(),
    ]);
    state.tasks = result[0];
    state.events = result[1];
    state.projects = result[2];
    renderProjectOptions();
  }

  function switchView(view) {
    if (!["today", "tasks", "week"].includes(view)) return;
    state.view = view;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderProjectOptions(selectedValue) {
    if (!dom.taskProject) return;
    dom.taskProject.innerHTML =
      '<option value="">无项目</option>' +
      state.projects
        .map(function (project) {
          return (
            '<option value="' +
            escapeHtml(project.id) +
            '">' +
            escapeHtml(project.name) +
            "</option>"
          );
        })
        .join("");
    dom.taskProject.value = selectedValue || "";
  }

  function resetItemForm() {
    dom.itemForm.reset();
    dom.itemId.value = "";
    dom.itemTitle.value = "";
    dom.itemNotes.value = "";
    dom.taskPriority.value = "2";
    dom.taskDuration.value = "30";
    dom.taskDeadlineDate.value = dateInputValue(new Date());
    dom.taskDeadlineTime.value = "18:00";
    dom.eventDate.value = dateInputValue(new Date());
    dom.eventStart.value = "14:00";
    dom.eventEnd.value = "15:00";
    dom.itemFormError.hidden = true;
    dom.itemDeleteButton.hidden = true;
    renderProjectOptions();
  }

  function setItemType(type, isEditing) {
    state.itemType = type;
    dom.taskFields.hidden = type !== "task";
    dom.eventFields.hidden = type !== "event";
    dom.itemDialogTitle.textContent =
      (isEditing ? "编辑" : "新建") + (type === "task" ? "任务" : "固定日程");
    dom.itemDialogEyebrow.textContent = isEditing ? "更新信息" : "快速记录";
    dom.itemSubmitButton.textContent =
      (isEditing ? "保存修改" : "保存") + (type === "task" ? "任务" : "日程");

    dom.itemTypeControl.querySelectorAll("[data-item-type]").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.itemType === type);
      button.disabled = Boolean(isEditing);
    });
  }

  function openItemDialog(type, item) {
    resetItemForm();
    setItemType(type, Boolean(item));

    if (item) {
      dom.itemDeleteButton.hidden = false;
      dom.itemId.value = item.id;
      dom.itemTitle.value = item.title || "";
      dom.itemNotes.value = item.notes || "";

      if (type === "task") {
        dom.taskPriority.value = String(item.priority || 2);
        dom.taskDuration.value = String(item.estimated_minutes || 30);
        dom.taskDeadlineDate.value = dateInputValue(item.deadline_at);
        dom.taskDeadlineTime.value = timeInputValue(item.deadline_at) || "18:00";
        renderProjectOptions(item.project_id || "");
      } else {
        dom.eventDate.value = dateInputValue(item.start_at);
        dom.eventStart.value = timeInputValue(item.start_at);
        dom.eventEnd.value = timeInputValue(item.end_at);
      }
    }

    dom.itemDialog.showModal();
    window.setTimeout(function () {
      dom.itemTitle.focus();
    }, 0);
  }

  function closeItemDialog() {
    if (dom.itemDialog.open) dom.itemDialog.close();
  }

  async function saveItem(event) {
    event.preventDefault();
    dom.itemFormError.hidden = true;
    var title = dom.itemTitle.value.trim();
    if (!title) {
      showFormError("请先填写标题。");
      return;
    }

    var id = dom.itemId.value;
    dom.itemSubmitButton.disabled = true;

    try {
      if (state.itemType === "task") {
        var deadlineAt = dom.taskDeadlineDate.value
          ? combineLocalDateTime(
              dom.taskDeadlineDate.value,
              dom.taskDeadlineTime.value || "18:00",
            )
          : null;
        var taskPayload = {
          title: title,
          notes: dom.itemNotes.value.trim(),
          priority: Number(dom.taskPriority.value),
          estimated_minutes: Number(dom.taskDuration.value),
          deadline_at: deadlineAt,
          project_id: dom.taskProject.value || null,
        };

        if (id) {
          await data.updateTask(id, taskPayload);
          showToast("任务已更新");
        } else {
          await data.createTask(
            Object.assign(taskPayload, {
              scheduled_start: null,
              scheduled_end: null,
              status: "todo",
              completed_at: null,
            }),
          );
          showToast("任务已加入任务箱");
        }
      } else {
        var startAt = combineLocalDateTime(
          dom.eventDate.value,
          dom.eventStart.value,
        );
        var endAt = combineLocalDateTime(dom.eventDate.value, dom.eventEnd.value);
        if (!startAt || !endAt) {
          showFormError("请填写完整的日期和时间。");
          return;
        }
        if (new Date(endAt) <= new Date(startAt)) {
          showFormError("结束时间必须晚于开始时间。");
          return;
        }

        var eventPayload = {
          title: title,
          notes: dom.itemNotes.value.trim(),
          start_at: startAt,
          end_at: endAt,
          is_all_day: false,
        };

        if (id) {
          await data.updateEvent(id, eventPayload);
          showToast("日程已更新");
        } else {
          await data.createEvent(eventPayload);
          showToast("固定日程已创建");
        }
      }

      closeItemDialog();
      await refreshData();
      render();
    } catch (error) {
      showFormError(error.message || "保存失败，请稍后重试。");
    } finally {
      dom.itemSubmitButton.disabled = false;
    }
  }

  function showFormError(message) {
    dom.itemFormError.textContent = message;
    dom.itemFormError.hidden = false;
  }

  async function deleteCurrentItem() {
    var id = dom.itemId.value;
    if (!id) return;
    var item =
      state.itemType === "task" ? taskById(id) : eventById(id);
    if (!item) return;
    var noun = state.itemType === "task" ? "任务" : "日程";
    if (!window.confirm("确定删除" + noun + "“" + item.title + "”吗？")) return;

    if (state.itemType === "task") {
      await data.deleteTask(id);
    } else {
      await data.deleteEvent(id);
    }
    closeItemDialog();
    await refreshData();
    render();
    showToast(noun + "已删除", "warning");
  }

  function taskById(id) {
    return state.tasks.find(function (task) {
      return task.id === id;
    });
  }

  function eventById(id) {
    return state.events.find(function (item) {
      return item.id === id;
    });
  }

  async function toggleTask(id) {
    var task = taskById(id);
    if (!task) return;
    var isDone = task.status === "done";
    await data.updateTask(id, {
      status: isDone ? "todo" : "done",
      completed_at: isDone ? null : new Date().toISOString(),
    });
    await refreshData();
    render();
    showToast(isDone ? "任务已重新打开" : "任务完成，下一项已更新");
  }

  async function unplanTask(id) {
    var task = taskById(id);
    if (!task) return;
    await data.updateTask(id, {
      scheduled_start: null,
      scheduled_end: null,
    });
    await refreshData();
    render();
    showToast("任务已移回任务箱，可重新排期", "warning");
  }

  async function deleteTask(id) {
    var task = taskById(id);
    if (!task) return;
    if (!window.confirm("确定删除任务“" + task.title + "”吗？")) return;
    await data.deleteTask(id);
    await refreshData();
    render();
    showToast("任务已删除", "warning");
  }

  async function deleteEvent(id) {
    var item = eventById(id);
    if (!item) return;
    if (!window.confirm("确定删除日程“" + item.title + "”吗？")) return;
    await data.deleteEvent(id);
    await refreshData();
    render();
    showToast("日程已删除", "warning");
  }

  function roundUpToQuarter(date) {
    var result = new Date(date);
    result.setSeconds(0, 0);
    var minutes = result.getMinutes();
    var next = Math.ceil(minutes / 15) * 15;
    result.setMinutes(next);
    return result;
  }

  function atToday(time) {
    var parts = time.split(":").map(Number);
    var now = new Date();
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      parts[0],
      parts[1],
      0,
      0,
    );
  }

  function mergeIntervals(intervals) {
    if (!intervals.length) return [];
    var sorted = intervals
      .slice()
      .sort(function (a, b) {
        return a.start - b.start;
      });
    var merged = [sorted[0]];

    sorted.slice(1).forEach(function (item) {
      var last = merged[merged.length - 1];
      if (item.start <= last.end) {
        last.end = Math.max(last.end, item.end);
      } else {
        merged.push(item);
      }
    });
    return merged;
  }

  function calculateSlots(task) {
    var workStart = atToday(config.workdayStart);
    var workEnd = atToday(config.workdayEnd);
    var now = new Date();
    var afterHours = now >= workEnd;
    var scanStart = afterHours
      ? workStart
      : new Date(Math.max(workStart.getTime(), roundUpToQuarter(now).getTime()));
    var duration = Number(task.estimated_minutes) * 60 * 1000;

    var occupied = [];
    state.events.forEach(function (event) {
      if (!isToday(event.start_at)) return;
      occupied.push({
        start: Math.max(new Date(event.start_at).getTime(), workStart.getTime()),
        end: Math.min(new Date(event.end_at).getTime(), workEnd.getTime()),
      });
    });
    state.tasks.forEach(function (item) {
      if (
        item.id === task.id ||
        item.status === "done" ||
        !item.scheduled_start ||
        !isToday(item.scheduled_start)
      ) {
        return;
      }
      occupied.push({
        start: Math.max(
          new Date(item.scheduled_start).getTime(),
          workStart.getTime(),
        ),
        end: Math.min(new Date(item.scheduled_end).getTime(), workEnd.getTime()),
      });
    });

    occupied = mergeIntervals(
      occupied.filter(function (item) {
        return item.end > item.start && item.end > scanStart.getTime();
      }),
    );

    var slots = [];
    var cursor = scanStart.getTime();
    occupied.forEach(function (interval) {
      if (interval.start - cursor >= duration && slots.length < 3) {
        slots.push({ start: cursor, end: cursor + duration });
      }
      cursor = Math.max(cursor, interval.end);
    });

    if (workEnd.getTime() - cursor >= duration && slots.length < 3) {
      slots.push({ start: cursor, end: cursor + duration });
    }

    return {
      slots: slots,
      afterHours: afterHours,
    };
  }

  function openScheduleDialog(task) {
    if (!task || task.status === "done") return;
    var result = calculateSlots(task);
    if (!result.slots.length) {
      showToast(
        "今天没有足够的连续空档，请缩短预计耗时或调整已有安排。",
        "warning",
      );
      return;
    }

    state.scheduleTaskId = task.id;
    state.scheduleSlots = result.slots;
    state.selectedSlotIndex = 0;

    dom.scheduleTaskSummary.innerHTML =
      "<strong>" +
      escapeHtml(task.title) +
      '</strong><div class="meta-row">' +
      priorityBadge(task) +
      projectBadge(task) +
      '<span class="meta-item">' +
      icons.clock +
      escapeHtml(task.estimated_minutes) +
      " 分钟</span>" +
      "</div>";

    dom.recommendationExplanation.textContent =
      priorityInfo(task.priority).label +
      "；已避开今天的固定日程和已排期任务。选择一个完整空档后确认。";
    dom.afterHoursNote.hidden = !result.afterHours;

    dom.slotList.innerHTML = result.slots
      .map(function (slot, index) {
        return (
          '<label class="slot-option ' +
          (index === 0 ? "is-selected" : "") +
          '" data-slot-index="' +
          index +
          '">' +
          '<input type="radio" name="schedule-slot" value="' +
          index +
          '" ' +
          (index === 0 ? "checked" : "") +
          " />" +
          '<span class="radio-mark"></span>' +
          '<span class="slot-copy"><strong>' +
          escapeHtml(
            formatTime(slot.start) + "–" + formatTime(slot.end),
          ) +
          "</strong><span>" +
          (index === 0 ? "首选：当天最早完整空档" : "备选时间段") +
          "</span></span>" +
          '<span class="slot-duration">' +
          escapeHtml(task.estimated_minutes) +
          " 分钟</span></label>"
        );
      })
      .join("");

    dom.confirmScheduleButton.disabled = false;
    dom.scheduleDialog.showModal();
  }

  function scheduleHighestPriority() {
    var task = sortTasks(
      state.tasks.filter(function (item) {
        return item.status === "todo" && !item.scheduled_start;
      }),
    )[0];
    if (!task) {
      showToast("没有等待排期的任务", "warning");
      return;
    }
    openScheduleDialog(task);
  }

  async function confirmSchedule() {
    var task = taskById(state.scheduleTaskId);
    var slot = state.scheduleSlots[state.selectedSlotIndex];
    if (!task || !slot) return;

    dom.confirmScheduleButton.disabled = true;
    try {
      await data.updateTask(task.id, {
        scheduled_start: new Date(slot.start).toISOString(),
        scheduled_end: new Date(slot.end).toISOString(),
      });
      dom.scheduleDialog.close();
      await refreshData();
      state.view = "today";
      render();
      showToast(
        "已将“" +
          task.title +
          "”安排到 " +
          formatTime(slot.start) +
          "–" +
          formatTime(slot.end),
      );
    } catch (error) {
      showToast(error.message || "排期保存失败", "danger");
    } finally {
      dom.confirmScheduleButton.disabled = false;
    }
  }

  function showToast(message, type) {
    var toast = document.createElement("div");
    toast.className = "toast" + (type ? " is-" + type : "");
    toast.innerHTML =
      '<span class="toast-mark"></span><span>' + escapeHtml(message) + "</span>";
    dom.toastRegion.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 3200);
  }

  function resolveTheme(choice) {
    if (choice !== "system") return choice;
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(choice, persist) {
    var resolved = resolveTheme(choice);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = choice;
    if (persist) window.localStorage.setItem(config.themeKey, choice);
    dom.themeMenu.querySelectorAll("[data-theme-choice]").forEach(function (button) {
      button.classList.toggle("is-selected", button.dataset.themeChoice === choice);
    });
  }

  function toggleThemeMenu() {
    var willOpen = dom.themeMenu.hidden;
    dom.themeMenu.hidden = !willOpen;
    dom.themeMenuButton.setAttribute("aria-expanded", String(willOpen));
  }

  function closeThemeMenu() {
    dom.themeMenu.hidden = true;
    dom.themeMenuButton.setAttribute("aria-expanded", "false");
  }

  function handleViewAction(event) {
    var button = event.target.closest("[data-action]");
    if (!button) return;
    var action = button.dataset.action;
    var id = button.dataset.id;

    if (action === "open-new-task") openItemDialog("task");
    else if (action === "open-new-event") openItemDialog("event");
    else if (action === "go-tasks") switchView("tasks");
    else if (action === "go-today") switchView("today");
    else if (action === "auto-schedule") scheduleHighestPriority();
    else if (action === "schedule-task") openScheduleDialog(taskById(id));
    else if (action === "toggle-task") toggleTask(id);
    else if (action === "unplan-task") unplanTask(id);
    else if (action === "edit-task") openItemDialog("task", taskById(id));
    else if (action === "delete-task") deleteTask(id);
    else if (action === "edit-event") openItemDialog("event", eventById(id));
    else if (action === "delete-event") deleteEvent(id);
    else if (action === "filter-tasks") {
      state.taskFilter = button.dataset.filter;
      renderTasks();
    }
  }

  function bindStaticEvents() {
    document.querySelectorAll("[data-view]").forEach(function (button) {
      button.addEventListener("click", function () {
        switchView(button.dataset.view);
      });
    });

    dom.newItemButton.addEventListener("click", function () {
      openItemDialog("task");
    });
    dom.mobileNewItem.addEventListener("click", function () {
      openItemDialog("task");
    });
    dom.viewRoot.addEventListener("click", handleViewAction);
    dom.itemForm.addEventListener("submit", saveItem);
    dom.itemDeleteButton.addEventListener("click", deleteCurrentItem);

    dom.itemTypeControl
      .querySelectorAll("[data-item-type]")
      .forEach(function (button) {
        button.addEventListener("click", function () {
          if (!button.disabled) setItemType(button.dataset.itemType, false);
        });
      });

    document.querySelectorAll("[data-close-dialog]").forEach(function (button) {
      button.addEventListener("click", closeItemDialog);
    });
    document.querySelectorAll("[data-close-schedule]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (dom.scheduleDialog.open) dom.scheduleDialog.close();
      });
    });

    dom.slotList.addEventListener("change", function (event) {
      var input = event.target.closest('input[name="schedule-slot"]');
      if (!input) return;
      state.selectedSlotIndex = Number(input.value);
      dom.slotList.querySelectorAll(".slot-option").forEach(function (label) {
        label.classList.toggle(
          "is-selected",
          Number(label.dataset.slotIndex) === state.selectedSlotIndex,
        );
      });
    });
    dom.confirmScheduleButton.addEventListener("click", confirmSchedule);

    dom.themeMenuButton.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleThemeMenu();
    });
    dom.themeMenu.addEventListener("click", function (event) {
      var button = event.target.closest("[data-theme-choice]");
      if (!button) return;
      applyTheme(button.dataset.themeChoice, true);
      closeThemeMenu();
    });
    document.addEventListener("click", function (event) {
      if (!event.target.closest(".theme-control")) closeThemeMenu();
    });

    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", function () {
        var preference =
          document.documentElement.dataset.themePreference || "system";
        if (preference === "system") applyTheme("system", false);
      });

    dom.mobileNavToggle.addEventListener("click", function () {
      var sidebar = document.querySelector(".sidebar");
      var isOpen = sidebar.classList.toggle("is-mobile-open");
      dom.mobileNavToggle.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "n" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        var tag = document.activeElement && document.activeElement.tagName;
        if (!["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
          event.preventDefault();
          openItemDialog("task");
        }
      }
    });
  }

  function cacheDom() {
    dom.viewRoot = document.getElementById("view-root");
    dom.pageTitle = document.getElementById("page-title");
    dom.pageEyebrow = document.getElementById("page-eyebrow");
    dom.sidebarTaskCount = document.getElementById("sidebar-task-count");
    dom.storageModeLabel = document.getElementById("storage-mode-label");
    dom.storageModeDetail = document.getElementById("storage-mode-detail");
    dom.newItemButton = document.getElementById("new-item-button");
    dom.mobileNewItem = document.getElementById("mobile-new-item");
    dom.mobileNavToggle = document.getElementById("mobile-nav-toggle");
    dom.themeMenuButton = document.getElementById("theme-menu-button");
    dom.themeMenu = document.getElementById("theme-menu");
    dom.itemDialog = document.getElementById("item-dialog");
    dom.itemForm = document.getElementById("item-form");
    dom.itemId = document.getElementById("item-id");
    dom.itemTitle = document.getElementById("item-title");
    dom.itemNotes = document.getElementById("item-notes");
    dom.itemDialogTitle = document.getElementById("item-dialog-title");
    dom.itemDialogEyebrow = document.getElementById("item-dialog-eyebrow");
    dom.itemSubmitButton = document.getElementById("item-submit-button");
    dom.itemDeleteButton = document.getElementById("item-delete-button");
    dom.itemTypeControl = document.getElementById("item-type-control");
    dom.taskFields = document.getElementById("task-fields");
    dom.eventFields = document.getElementById("event-fields");
    dom.taskPriority = document.getElementById("task-priority");
    dom.taskDuration = document.getElementById("task-duration");
    dom.taskDeadlineDate = document.getElementById("task-deadline-date");
    dom.taskDeadlineTime = document.getElementById("task-deadline-time");
    dom.taskProject = document.getElementById("task-project");
    dom.eventDate = document.getElementById("event-date");
    dom.eventStart = document.getElementById("event-start");
    dom.eventEnd = document.getElementById("event-end");
    dom.itemFormError = document.getElementById("item-form-error");
    dom.scheduleDialog = document.getElementById("schedule-dialog");
    dom.scheduleTaskSummary = document.getElementById("schedule-task-summary");
    dom.recommendationExplanation = document.getElementById(
      "recommendation-explanation",
    );
    dom.slotList = document.getElementById("slot-list");
    dom.afterHoursNote = document.getElementById("after-hours-note");
    dom.confirmScheduleButton = document.getElementById(
      "confirm-schedule-button",
    );
    dom.toastRegion = document.getElementById("toast-region");
  }

  async function init() {
    cacheDom();
    bindStaticEvents();
    applyTheme(
      window.localStorage.getItem(config.themeKey) || "system",
      false,
    );

    try {
      state.mode = await data.init();
      await refreshData();
      render();
      if (state.mode.type === "local") {
        showToast("已进入本地模式，所有核心功能均可离线使用", "warning");
      }
    } catch (error) {
      console.error("[Flowday] Initialization failed.", error);
      dom.viewRoot.innerHTML =
        '<div class="empty-state"><span class="empty-state-icon">' +
        icons.alert +
        "</span><h3>初始化失败</h3><p>" +
        escapeHtml(error.message || "请刷新页面后重试。") +
        "</p></div>";
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
