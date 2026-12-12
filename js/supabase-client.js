/* Supabase connection. Fill these values from Project Settings > API. */
(function () {
  var config = window.SUPABASE_CONFIG || {};
  if (!config.url || !config.anonKey || config.url.indexOf("YOUR_") >= 0 || config.anonKey.indexOf("YOUR_") >= 0 || !window.supabase) {
    console.warn("Supabase is not configured. Edit js/supabase-config.js.");
    return;
  }
  window.supabaseClient = window.supabase.createClient(config.url, config.anonKey);
})();
