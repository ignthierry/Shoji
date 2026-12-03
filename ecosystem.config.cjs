// Konfigurasi PM2 — portabel (cwd diambil dari lokasi file ini), tidak terikat path server.
// Deploy lewat ./deploy.sh: pull -> cek dependensi -> build -> reload PM2 -> health check.
const path = require("path");

module.exports = {
  apps: [
    {
      name: "shoji-rt27",
      cwd: __dirname,
      script: path.join(__dirname, "node_modules/.bin/next"),
      args: "start -p 3030 -H 127.0.0.1",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3030,
      },
    },
  ],
};
