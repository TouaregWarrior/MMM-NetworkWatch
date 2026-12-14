Module.register("MMM-NetworkWatch", {
  defaults: {
    devices: [], updateInterval: 30000, timeout: 2000, failureThreshold: 3,
    slowThreshold: 100, width: "350px", showUpdateTime: true, showSummary: true,
    showColumnHeaders: true, offlineOnly: false, useColors: true, sortBy: "config"
  },
  start() {
    this.sendSocketNotification("NW_READY");
  },
  getStyles() { return ["MMM-NetworkWatch.css"]; },
  getHeader() {
    const time = this.report?.time;
    const stamp = time && this.config.showUpdateTime
      ? " (" + new Date(time).toLocaleTimeString("en-GB", {hour12:false}) + ")" : "";
    return (this.data.header || "Network Watch") + stamp;
  },
  socketNotificationReceived(type, report) {
    if (type !== "NW_REPORT" || (!report.single && report.index !== undefined &&
        report.index !== Number(this.data.index ?? this.identifier.split("_")[1]))) return;
    this.report = report;
    this.updateDom(0);
  },
  duration(ms) {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    if (seconds < 60) return seconds + "s";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + "m";
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? hours + "h " + minutes % 60 + "m" :
      Math.floor(hours / 24) + "d " + hours % 24 + "h";
  },
  getDom() {
    const c = this.config;
    const root = document.createElement("div");
    root.className = "nw" + (c.useColors ? " nw-colour" : "");
    const width = /^\d+(px)?$/.test(c.width) && parseInt(c.width) > 0 ? parseInt(c.width) : 350;
    for (const el of [root, document.getElementById(this.identifier)]) {
      if (el) Object.assign(el.style, {width: width + "px", maxWidth: "100%"});
    }
    if (!this.report?.rows) {
      root.textContent = this.report?.error || "Checking devices…";
      return root;
    }
    const {rows, time} = this.report;
    const order = ["Offline","Error","Retry","Slow","Online"];
    const visible = rows.filter(r => !c.offlineOnly || ["Offline","Error"].includes(r.status));
    if (c.sortBy === "name") visible.sort((a,b) => a.name.localeCompare(b.name));
    if (c.sortBy === "status") visible.sort((a,b) => order.indexOf(a.status) - order.indexOf(b.status));
    const line = (text, cls) => {
      const el = document.createElement("div");
      el.className = cls;
      el.textContent = text;
      root.appendChild(el);
    };
    if (!visible.length) line("No confirmed outages", "nw-empty");
    if (visible.length && c.showColumnHeaders) {
      const heading = document.createElement("div");
      heading.className = "nw-headings";
      for (const title of ["Device", "Status", "Response / Down"]) {
        const label = document.createElement("span");
        label.textContent = title;
        heading.appendChild(label);
      }
      root.appendChild(heading);
    }
    for (const r of visible) {
      const row = document.createElement("div");
      row.className = "nw-row nw-" + r.status;
      for (const value of [r.name, r.status, r.status === "Offline" ? this.duration(time - r.since) : r.detail]) {
        const cell = document.createElement("span");
        cell.textContent = value;
        row.appendChild(cell);
      }
      root.appendChild(row);
    }
    if (c.showSummary) {
      const counts = order.reverse().map(status => {
        const n = rows.filter(r => r.status === status).length;
        return n ? n + " " + status.toLowerCase() : "";
      });
      line(counts.filter(Boolean).join("  ·  "), "nw-summary");
    }
    return root;
  }
});
