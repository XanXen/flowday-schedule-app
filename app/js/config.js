(function () {
  "use strict";

  /**
   * Browser-safe configuration only.
   *
   * Keep `enabled: false` for the offline-first interview demo. In this mode
   * the app does not request the Supabase CDN and opens directly from file://.
   *
   * To connect later:
   * 1. Run supabase/schema.sql and supabase/seed.sql.
   * 2. Enable Anonymous Sign-ins in the Supabase dashboard.
   * 3. Set enabled to true and add the project URL plus a publishable/anon key.
   *
   * Never put a service_role key, sb_secret key, database password, or JWT
   * signing secret in this file.
   */
  window.SCHEDULE_APP_CONFIG = Object.freeze({
    appName: "Flowday",
    storageKey: "schedule-app-data-v1",
    themeKey: "schedule-app-theme",
    timezone: "Asia/Shanghai",
    workdayStart: "09:00",
    workdayEnd: "18:00",
    supabase: Object.freeze({
      enabled: false,
      url: "",
      publicKey: "",
      sdkUrl: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
      loadTimeoutMs: 4500,
    }),
  });
})();
