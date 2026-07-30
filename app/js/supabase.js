(function () {
  "use strict";

  var config = window.SCHEDULE_APP_CONFIG;
  var mode = {
    type: "local",
    label: "本地模式",
    detail: "数据仅保存在当前浏览器",
    reason: "默认使用离线数据",
  };
  var client = null;
  var memoryData = null;

  function makeId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return (
      prefix +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 10)
    );
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function localDateKey(date) {
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join(
      "-",
    );
  }

  function dateAt(date, time) {
    var parts = time.split(":").map(Number);
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      parts[0],
      parts[1],
      0,
      0,
    ).toISOString();
  }

  function plusDaysAt(date, days, time) {
    var target = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    return dateAt(target, time);
  }

  function createDemoData() {
    var now = new Date();
    var projectId = makeId("project");
    var createdAt = now.toISOString();

    return {
      version: 1,
      initialized: true,
      projects: [
        {
          id: projectId,
          user_id: "local-user",
          name: "日程工具演示",
          color: "#5B5BD6",
          created_at: createdAt,
          updated_at: createdAt,
        },
      ],
      events: [
        {
          id: makeId("event"),
          user_id: "local-user",
          title: "产品周会",
          notes: "同步本周进展与待跟进事项",
          start_at: dateAt(now, "09:30"),
          end_at: dateAt(now, "10:00"),
          is_all_day: false,
          created_at: createdAt,
          updated_at: createdAt,
        },
        {
          id: makeId("event"),
          user_id: "local-user",
          title: "客户方案评审",
          notes: "确认方案范围、风险和下一步动作",
          start_at: dateAt(now, "15:00"),
          end_at: dateAt(now, "16:00"),
          is_all_day: false,
          created_at: createdAt,
          updated_at: createdAt,
        },
      ],
      tasks: [
        {
          id: makeId("task"),
          user_id: "local-user",
          project_id: projectId,
          title: "完善项目方案",
          notes: "根据评审意见补充范围与风险说明",
          priority: 3,
          estimated_minutes: 60,
          deadline_at: plusDaysAt(now, 1, "17:00"),
          scheduled_start: dateAt(now, "10:30"),
          scheduled_end: dateAt(now, "11:30"),
          status: "todo",
          completed_at: null,
          created_at: createdAt,
          updated_at: createdAt,
        },
        {
          id: makeId("task"),
          user_id: "local-user",
          project_id: projectId,
          title: "整理客户会议纪要",
          notes: "输出结论、负责人和跟进时间",
          priority: 3,
          estimated_minutes: 45,
          deadline_at: dateAt(now, "18:00"),
          scheduled_start: null,
          scheduled_end: null,
          status: "todo",
          completed_at: null,
          created_at: new Date(now.getTime() + 1000).toISOString(),
          updated_at: createdAt,
        },
        {
          id: makeId("task"),
          user_id: "local-user",
          project_id: projectId,
          title: "回复合作方邮件",
          notes: "确认素材交付时间",
          priority: 2,
          estimated_minutes: 30,
          deadline_at: dateAt(now, "17:30"),
          scheduled_start: null,
          scheduled_end: null,
          status: "todo",
          completed_at: null,
          created_at: new Date(now.getTime() + 2000).toISOString(),
          updated_at: createdAt,
        },
        {
          id: makeId("task"),
          user_id: "local-user",
          project_id: projectId,
          title: "更新本周工作进度",
          notes: "补充已完成事项和下周计划",
          priority: 1,
          estimated_minutes: 30,
          deadline_at: plusDaysAt(now, 2, "18:00"),
          scheduled_start: null,
          scheduled_end: null,
          status: "todo",
          completed_at: null,
          created_at: new Date(now.getTime() + 3000).toISOString(),
          updated_at: createdAt,
        },
      ],
    };
  }

  function normalizeData(value) {
    if (
      !value ||
      !Array.isArray(value.tasks) ||
      !Array.isArray(value.events) ||
      !Array.isArray(value.projects)
    ) {
      return createDemoData();
    }
    return value;
  }

  function loadLocalData() {
    if (memoryData) return memoryData;

    try {
      var saved = window.localStorage.getItem(config.storageKey);
      memoryData = saved ? normalizeData(JSON.parse(saved)) : createDemoData();
      window.localStorage.setItem(config.storageKey, JSON.stringify(memoryData));
    } catch (error) {
      memoryData = createDemoData();
      mode.detail = "浏览器存储受限，数据保存在当前页面";
      mode.reason = error && error.message ? error.message : "localStorage 不可用";
    }

    return memoryData;
  }

  function saveLocalData(data) {
    memoryData = data;
    try {
      window.localStorage.setItem(config.storageKey, JSON.stringify(data));
    } catch (error) {
      mode.detail = "浏览器存储受限，数据保存在当前页面";
      mode.reason = error && error.message ? error.message : "localStorage 不可用";
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function localList(collection) {
    return Promise.resolve(clone(loadLocalData()[collection]));
  }

  function localCreate(collection, payload) {
    var data = loadLocalData();
    var singular = collection === "tasks" ? "task" : "event";
    var now = new Date().toISOString();
    var record = Object.assign(
      {
        id: makeId(singular),
        user_id: "local-user",
        created_at: now,
        updated_at: now,
      },
      payload,
    );

    data[collection].push(record);
    saveLocalData(data);
    return Promise.resolve(clone(record));
  }

  function localUpdate(collection, id, patch) {
    var data = loadLocalData();
    var index = data[collection].findIndex(function (item) {
      return item.id === id;
    });

    if (index === -1) {
      return Promise.reject(new Error("没有找到要更新的数据"));
    }

    var next = Object.assign({}, data[collection][index], patch, {
      updated_at: new Date().toISOString(),
    });

    if (collection === "tasks") {
      if (next.status === "done" && !next.completed_at) {
        next.completed_at = new Date().toISOString();
      }
      if (next.status === "todo") {
        next.completed_at = null;
      }
    }

    data[collection][index] = next;
    saveLocalData(data);
    return Promise.resolve(clone(next));
  }

  function localDelete(collection, id) {
    var data = loadLocalData();
    var before = data[collection].length;
    data[collection] = data[collection].filter(function (item) {
      return item.id !== id;
    });
    saveLocalData(data);
    return Promise.resolve(before !== data[collection].length);
  }

  function loadSupabaseSdk() {
    if (window.supabase && window.supabase.createClient) {
      return Promise.resolve();
    }

    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var timeout = window.setTimeout(function () {
        script.remove();
        reject(new Error("Supabase SDK 加载超时"));
      }, config.supabase.loadTimeoutMs);

      script.src = config.supabase.sdkUrl;
      script.async = true;
      script.onload = function () {
        window.clearTimeout(timeout);
        if (window.supabase && window.supabase.createClient) {
          resolve();
        } else {
          reject(new Error("Supabase SDK 未正确加载"));
        }
      };
      script.onerror = function () {
        window.clearTimeout(timeout);
        reject(new Error("无法加载 Supabase SDK"));
      };
      document.head.appendChild(script);
    });
  }

  function hasRemoteConfig() {
    var remote = config.supabase;
    return Boolean(
      remote &&
        remote.enabled &&
        remote.url &&
        remote.publicKey &&
        !remote.url.includes("YOUR_"),
    );
  }

  async function ensureRemoteSession() {
    var sessionResult = await client.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    if (sessionResult.data && sessionResult.data.session) {
      return sessionResult.data.session;
    }

    var signInResult = await client.auth.signInAnonymously();
    if (signInResult.error) throw signInResult.error;
    return signInResult.data.session;
  }

  async function remoteSelect(table) {
    var result = await client.from(table).select("*");
    if (result.error) throw result.error;
    return result.data || [];
  }

  async function seedRemoteIfEmpty() {
    var rows = await Promise.all([remoteSelect("tasks"), remoteSelect("events")]);
    if (rows[0].length || rows[1].length) return;

    var seedResult = await client.rpc("seed_demo_data");
    if (seedResult.error) throw seedResult.error;
  }

  function switchToLocal(error) {
    mode = {
      type: "local",
      label: "本地模式",
      detail: "数据仅保存在当前浏览器",
      reason: error && error.message ? error.message : "Supabase 不可用",
    };
    client = null;
    loadLocalData();
  }

  async function init() {
    if (!hasRemoteConfig()) {
      switchToLocal(new Error("未启用 Supabase，使用离线演示数据"));
      return clone(mode);
    }

    try {
      await loadSupabaseSdk();
      client = window.supabase.createClient(
        config.supabase.url,
        config.supabase.publicKey,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        },
      );
      await ensureRemoteSession();
      await seedRemoteIfEmpty();
      mode = {
        type: "remote",
        label: "云端模式",
        detail: "数据已由 Supabase 与 RLS 保护",
        reason: "",
      };
    } catch (error) {
      console.warn("[Flowday] Supabase unavailable, using localStorage.", error);
      switchToLocal(error);
    }

    return clone(mode);
  }

  async function remoteCreate(table, payload) {
    var result = await client.from(table).insert(payload).select().single();
    if (result.error) throw result.error;
    return result.data;
  }

  async function remoteUpdate(table, id, patch) {
    var result = await client
      .from(table)
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (result.error) throw result.error;
    return result.data;
  }

  async function remoteDelete(table, id) {
    var result = await client.from(table).delete().eq("id", id);
    if (result.error) throw result.error;
    return true;
  }

  async function run(remoteAction, localAction) {
    if (mode.type !== "remote" || !client) {
      return localAction();
    }

    try {
      return await remoteAction();
    } catch (error) {
      console.warn("[Flowday] Remote request failed, switching to localStorage.", error);
      switchToLocal(error);
      return localAction();
    }
  }

  window.ScheduleData = Object.freeze({
    init: init,
    getMode: function () {
      return clone(mode);
    },
    listTasks: function () {
      return run(
        function () {
          return remoteSelect("tasks");
        },
        function () {
          return localList("tasks");
        },
      );
    },
    listEvents: function () {
      return run(
        function () {
          return remoteSelect("events");
        },
        function () {
          return localList("events");
        },
      );
    },
    listProjects: function () {
      return run(
        function () {
          return remoteSelect("projects");
        },
        function () {
          return localList("projects");
        },
      );
    },
    createTask: function (payload) {
      return run(
        function () {
          return remoteCreate("tasks", payload);
        },
        function () {
          return localCreate("tasks", payload);
        },
      );
    },
    updateTask: function (id, patch) {
      return run(
        function () {
          return remoteUpdate("tasks", id, patch);
        },
        function () {
          return localUpdate("tasks", id, patch);
        },
      );
    },
    deleteTask: function (id) {
      return run(
        function () {
          return remoteDelete("tasks", id);
        },
        function () {
          return localDelete("tasks", id);
        },
      );
    },
    createEvent: function (payload) {
      return run(
        function () {
          return remoteCreate("events", payload);
        },
        function () {
          return localCreate("events", payload);
        },
      );
    },
    updateEvent: function (id, patch) {
      return run(
        function () {
          return remoteUpdate("events", id, patch);
        },
        function () {
          return localUpdate("events", id, patch);
        },
      );
    },
    deleteEvent: function (id) {
      return run(
        function () {
          return remoteDelete("events", id);
        },
        function () {
          return localDelete("events", id);
        },
      );
    },
    resetLocalDemo: function () {
      memoryData = createDemoData();
      saveLocalData(memoryData);
      return Promise.resolve(clone(memoryData));
    },
    localDateKey: localDateKey,
  });
})();
