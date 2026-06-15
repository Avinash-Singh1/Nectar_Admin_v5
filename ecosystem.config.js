module.exports = {
  apps: [
    {
      // ── NectarPlus Patient SSR Frontend ─────────────────────────
      name: "nectar-ssr",
      // Use absolute node binary path — PM2 fork mode with .mjs requires this
      // to avoid ESM/nvm resolution issues
      script: "/root/.nvm/versions/node/v20.20.2/bin/node",
      args: "dist/nectar/server/server.mjs",

      // Fork mode — ESM .mjs files are incompatible with PM2 cluster mode
      instances: 1,
      exec_mode: "fork",

      watch: false,

      // Crash recovery
      autorestart: true,
      restart_delay: 3000,
      exp_backoff_restart_delay: 100,
      max_restarts: 10,

      // Memory limit — SSR apps use more RAM
      max_memory_restart: "800M",

      // Graceful shutdown — allow in-flight SSR renders to complete
      kill_timeout: 10000,
      listen_timeout: 10000,

      // Logs
      error_file: "./logs/pm2-error.log",
      out_file: "./logs/pm2-out.log",
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",

      // Environment
      env: {
        NODE_ENV: "development",
        PORT: 5100,
        NG_ALLOWED_HOSTS: "*",
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 5100,
        // Wildcard — nginx enforces domain-level access; Angular SSR should serve all
        NG_ALLOWED_HOSTS: "*",
      },
    },
  ],
};
