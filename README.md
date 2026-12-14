# MMM-NetworkWatch

A compact network monitor for [MagicMirror²](https://magicmirror.builders/) by TouaregWarrior. Checks run on the mirror server. No account or device agent is needed.

## Example

![MMM-NetworkWatch with sample readings](MMM-NetworkWatch.png)

Rendered with sample readings. The header is left-aligned in every region.

## Features

- Check named devices by ping, TCP connection or HTTP GET.
- Show latency, slow replies and consecutive failures. Once offline, the timer counts from the first missed check. One success clears the outage.
- Show only outages and check errors while keeping totals for all devices.

## Requirements

MagicMirror² on Raspberry Pi OS or Linux with Node.js 20+ compatible with your mirror release. Ping checks use the system ping command (install with `sudo apt install iputils-ping` if missing). No npm install required.

## Installation

Extract the ZIP into `~/MagicMirror/modules/` so that `MMM-NetworkWatch.js` sits directly inside `MMM-NetworkWatch/`.

To install with Git, run

```bash
cd ~/MagicMirror/modules
git clone https://github.com/TouaregWarrior/MMM-NetworkWatch.git
```

Restart MagicMirror after adding your configuration below.

## Updating

Replace the folder for ZIP installations. For Git installations run

```bash
cd ~/MagicMirror/modules/MMM-NetworkWatch
git pull
```

Restart MagicMirror after installing, updating or changing settings. If your PM2 process is named MagicMirror, run `pm2 restart MagicMirror`.

## Configuration

Add the object inside this example array to your existing modules array in `config/config.js`. This first check uses the mirror server itself.

```js
modules: [
  {
    module: "MMM-NetworkWatch",
    position: "top_right",
    header: "Network Watch",
    config: { devices: [{ name: "Mirror host", host: "127.0.0.1" }] }
  }
]
```

Full example with illustrative addresses. Replace them with your own devices and use a read-only URL that accepts GET.

```js
{
  module: "MMM-NetworkWatch",
  position: "top_right",
  header: "Network Watch",
  config: {
    width: "350px",
    updateInterval: 30000,
    timeout: 2000,
    slowThreshold: 100,
    failureThreshold: 3,
    showUpdateTime: true,
    showSummary: true,
    showColumnHeaders: true,
    offlineOnly: false,
    useColors: true,
    sortBy: "config",
    devices: [
      { name: "Router", type: "ping", host: "192.168.1.1" },
      { name: "NAS web port", type: "tcp", host: "192.168.1.20", port: 443 },
      { name: "Test mirror", type: "http", url: "http://192.168.1.30:8080/" }
    ]
  }
}
```

## Configuration Options

| Option | Default | Description |
| --- | --- | --- |
| header | unset | Set alongside `position`, outside `config`. Use `header: "Home Network"` to rename the panel. |
| width | "350px" | Positive whole number of pixels or px string. |
| updateInterval | 30000 | Milliseconds after each completed round, minimum 5000. Up to four checks run together. |
| timeout | 2000 | Milliseconds allowed per check. |
| slowThreshold | 100 | Successful replies at or above this many milliseconds show Slow. |
| failureThreshold | 3 | Consecutive misses before Offline. Retry shows the count until then. |
| showUpdateTime | true | Append local time with seconds to the header. |
| showColumnHeaders | true | Show Device, Status and Response / Down above the device list. The last column shows response time, time offline, retry count or error details. |
| showSummary | true | Count each status across all devices. Slow is counted separately from Online. |
| offlineOnly | false | Show only Offline and Error rows. Retry remains in the summary. |
| useColors | true | Colour status text. |
| sortBy | "config" | Use config order, "name" or "status" (offline first). |
| devices | [] | Supply at least one target. |
| devices[].name | required | Display label. |
| devices[].type | "ping" | "ping", "tcp" or "http". |
| devices[].host | unset | IP address or hostname for ping and TCP. |
| devices[].port | unset | TCP port number from 1 to 65535. |
| devices[].url | unset | Full HTTP or HTTPS address. Keep credentials out of config URLs. |

Ping measures round-trip time. TCP measures connection time. HTTP measures time to response headers and accepts 200–399 without following redirects. HTTPS validates certificates. A failed check can mean a blocked ping, a closed port or an HTTP error even if the device is running. Choose a check that matches the service you need.

Durations update on each report. Restarting the server clears in-memory history. An old timestamp indicates an old result. If configuration fails, check every device entry and restart.

## Notifications

No public notifications. NW_READY and NW_REPORT are internal socket messages.

## Development

Run `npm test` from the module folder. Tests use loopback connections and simulated ping output.

## Support

If you find this module useful, please consider buying me a coffee to support its continued development.

All my MagicMirror modules are developed and maintained in my spare time. Your support is greatly appreciated.

[![Buy Me a Coffee](https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png)](https://buymeacoffee.com/touaregwarrior)

## License

[MIT](LICENSE) © TouaregWarrior

## Changelog

[View changes](CHANGELOG.md)

See [CHANGELOG.md](CHANGELOG.md).
