const net = require("node:net");
const { execFile } = require("node:child_process");

function valid(d) {
  if (!d || typeof d.name !== "string" || !d.name.trim()) return false;
  if (d.type === "http") {
    try {
      const url = new URL(d.url);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  }
  return [undefined, "ping", "tcp"].includes(d.type) &&
    typeof d.host === "string" && (/^[a-z0-9][a-z0-9._-]{0,252}$/i.test(d.host) || net.isIP(d.host)) &&
    (d.type !== "tcp" || (Number.isInteger(d.port) && d.port > 0 && d.port <= 65535));
}

function probe(d, timeout) {
  return new Promise(resolve => {
    const start = performance.now();
    let conn, finished = false;
    const timer = setTimeout(() => finish(false), timeout);
    function finish(ok, ms, error) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      conn?.destroy();
      resolve({ ok, ms: ok ? Math.round(ms ?? performance.now() - start) : null, error });
    }
    if (d.type === "tcp") {
      conn = net.createConnection({host: d.host, port: d.port}, () => finish(true));
      conn.on("error", () => finish(false));
    } else if (d.type === "http") {
      const client = require(d.url.trim().toLowerCase().startsWith("https:") ? "node:https" : "node:http");
      conn = client.get(d.url, {agent: false}, res => {
        const ok = res.statusCode >= 200 && res.statusCode < 400;
        res.destroy();
        finish(ok);
      });
      conn.on("error", () => finish(false));
    } else {
      execFile("ping", ["-n", "-c", "1", d.host], {
        timeout, env: {...process.env, LC_ALL: "C"}
      }, (err, out, stderr) => {
        const unavailable = ["ENOENT","EACCES","EPERM"].includes(err?.code) ||
          /permission denied|operation not permitted/i.test(stderr);
        const match = out.match(/time[=<]([\d.]+)/);
        finish(!err, match ? Number(match[1]) : undefined, unavailable ? "Ping unavailable" : undefined);
      });
    }
  });
}

function state(prev, result, config, now) {
  if (result.error) return { status: "Error", detail: result.error };
  if (result.ok) return {
    status: result.ms >= config.slowThreshold ? "Slow" : "Online",
    detail: result.ms === 0 ? "<1 ms" : result.ms + " ms"
  };
  const failures = (prev?.failures || 0) + 1;
  const since = prev?.since ?? now;
  return { failures, since, status: failures >= config.failureThreshold ? "Offline" : "Retry",
    detail: failures + "/" + config.failureThreshold };
}
module.exports = {valid, probe, state};
