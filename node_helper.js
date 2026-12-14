const NodeHelper = require("node_helper");
const {valid, probe, state} = require("./monitor");

module.exports = NodeHelper.create({
  start() {
    this.jobs = [];
    // Read targets exclusively from the server's MagicMirror configuration.
    let modules = global.config?.modules;
    if (!Array.isArray(modules)) {
      const path = require("node:path");
      try {
        const file = process.env.MM_CONFIG_FILE || global.configuration_file || "config/config.js";
        modules = require(path.resolve(global.root_path || path.join(__dirname, "../.."), file)).modules;
      } catch { modules = []; }
    }
    modules.forEach((entry, index) => {
      if (entry.module !== "MMM-NetworkWatch" || entry.disabled) return;
      const c = entry.config || {};
      const devices = c.devices;
      const job = {index, rows: []};
      this.jobs.push(job);
      const send = () => this.sendSocketNotification("NW_REPORT", job.report);
      if (!Array.isArray(devices) || !devices.length || !devices.every(valid)) {
        job.report = {index, single: modules.filter(m => m.module === "MMM-NetworkWatch" && !m.disabled).length === 1, error: "Check devices in config.js"};
        return;
      }
      const positive = (v, fallback) => Number.isSafeInteger(v) && v > 0 ? v : fallback;
      const settings = {
        failureThreshold: positive(c.failureThreshold, 3),
        slowThreshold: positive(c.slowThreshold, 100)
      };
      const run = async () => {
        let next = 0;
        const rows = [];
        async function worker() {
          while (!job.stopped && next < devices.length) {
            const i = next++;
            const device = devices[i];
            const result = await probe(device, positive(c.timeout, 2000))
              .catch(() => ({error: "Check failed"}));
            rows[i] = {name: device.name, ...state(job.rows[i], result, settings, Date.now())};
          }
        }
        await Promise.all(Array.from({length: Math.min(4, devices.length)}, worker));
        if (job.stopped) return;
        job.rows = rows;
        job.report = {index, single: modules.filter(m => m.module === "MMM-NetworkWatch" && !m.disabled).length === 1, rows, time: Date.now()};
        send();
        job.timer = setTimeout(run, Math.max(5000, positive(c.updateInterval, 30000)));
      };
      run();
    });
  },
  socketNotificationReceived(type) {
    if (type !== "NW_READY") return;
    if (!this.jobs.length) this.sendSocketNotification("NW_REPORT", {error: "Module configuration unavailable"});
    for (const job of this.jobs) {
      if (job.report) this.sendSocketNotification("NW_REPORT", job.report);
    }
  },
  stop() {
    for (const job of this.jobs) {
      job.stopped = true;
      clearTimeout(job.timer);
    }
  }
});
