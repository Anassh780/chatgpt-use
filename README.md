# Claude Usage Tracker

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)](src/manifest.json)
[![No dependencies](https://img.shields.io/badge/dependencies-0-success)]()
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-blue.svg)](CONTRIBUTING.md)

A Chrome extension that puts your Claude.ai usage limits right below the chat composer. No API keys, no config, no pasted session tokens. If you're logged into Claude, it just works.

<p align="center">
  <img src="docs/screenshots/widget.png" alt="Widget preview (light)" width="100%">
</p>
<p align="center">
  <img src="docs/screenshots/widget-dark.png" alt="Widget preview (dark)" width="100%">
</p>

Three bars, three things you actually want to know:

- **5-hour session** - how much of your current rolling window you've burned
- **Weekly** - overall weekly cap across all models
- **Weekly · Opus** - separate Opus allowance if you're on a plan that has one

The fill color is blue while you're fine, turns amber at 70%, red at 90%. Thresholds are configurable.

## Why I made this

I kept running into the weekly limit on Claude without realizing I was close. Claude's own settings page shows usage, but you have to navigate away from your chat to see it, which kind of defeats the point.

I wanted the same info without leaving the tab, on any OS, with no session-key extraction. So, extension.

## Install

**Option 1: Load unpacked (any Chromium browser: Chrome, Edge, Brave, Arc, Opera)**

1. [Download the latest release zip](../../releases/latest) or clone this repo.
2. Unzip it. The files you need are in `src/` if you cloned, or at the top level if you downloaded the release zip.
3. Go to `chrome://extensions` in your browser.
4. Turn on **Developer mode** (top right corner).
5. Click **Load unpacked** and pick the folder with `manifest.json` inside it.
6. Open claude.ai. Done.

**Option 2: Build the release zip yourself**

```bash
git clone https://github.com/YOUR_USERNAME/claude-usage-tracker.git
cd claude-usage-tracker
./scripts/build.sh
# produces dist/claude-usage-tracker-vX.Y.Z.zip
```

I haven't published this to the Chrome Web Store yet. If there's interest I might; open an issue to nudge me.

## What it actually does

Every 60 seconds (configurable, 10-600s), the extension hits Claude's own internal usage endpoint:

```
GET https://claude.ai/api/organizations/{org_id}/usage
```

Your session cookie rides along automatically because the request goes to `claude.ai` from a context that has host permission for it. No cookies are ever read by the extension code.

The response comes back looking something like:

```json
{
  "five_hour":       { "utilization": 34, "resets_at": "2026-04-20T18:00:00Z" },
  "seven_day":       { "utilization": 72, "resets_at": "2026-04-24T04:00:00Z" },
  "seven_day_opus":  { "utilization": 93, "resets_at": "2026-04-26T12:00:00Z" }
}
```

The widget draws three bars. That's the whole trick.

The org ID is discovered once via `GET /api/organizations` and cached for 24 hours. If you're on a team account and it picks the wrong org, there's a "Clear cached organization" button in the options.

## Features

- Zero configuration. Sign in, extension works.
- Native-feeling UI. Blue bars match Claude's own settings page.
- Light and dark theme aware; follows `prefers-color-scheme` and Claude's own theme class.
- Shadow DOM isolation so Claude's CSS can't break the widget and vice versa.
- Toolbar popup with the same info for when you're not on claude.ai.
- Options page: refresh interval, warn/danger thresholds, Opus toggle.
- SPA-safe: re-mounts itself as you navigate between chats.
- Refreshes automatically when you tab back.
- No telemetry, no analytics, no third parties.

## Settings

Click the gear icon in the widget header (or right-click the toolbar icon → Options).

| Setting              | Default | Range     | Notes                                                |
| -------------------- | ------- | --------- | ---------------------------------------------------- |
| Refresh interval     | 60s     | 10-600s   | How often to poll the usage endpoint                 |
| Warning threshold    | 70%     | 0-100%    | Bars turn amber at or above                          |
| Danger threshold     | 90%     | 0-100%    | Bars turn red at or above                            |
| Show Opus bar        | on      | on/off    | Hide if your plan has no Opus allowance              |
| Clear cached org     | button  | -         | Forces re-detection on the next fetch                 |

## Project layout

```
claude-usage-tracker/
├── src/                    # the extension itself (load this into Chrome)
│   ├── manifest.json
│   ├── background.js       # service worker: API calls, org caching
│   ├── content.js          # injects the widget into claude.ai
│   ├── popup.{html,css,js} # toolbar popup
│   ├── options.{html,css,js}
│   └── icons/
├── scripts/
│   └── build.sh            # zips src/ into dist/ with a version tag
├── docs/
│   └── screenshots/
├── .github/
│   ├── workflows/release.yml
│   └── ISSUE_TEMPLATE/
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## Development

No build step, no npm, no framework. The whole extension is four JS files, two stylesheets, and two HTML files. Load them straight into Chrome and edit in place.

```bash
git clone https://github.com/YOUR_USERNAME/claude-usage-tracker.git
cd claude-usage-tracker
# Load src/ into chrome://extensions as unpacked
# Edit files, hit the reload button on the extension card, refresh claude.ai
```

To produce a release zip:

```bash
./scripts/build.sh
# writes dist/claude-usage-tracker-v<version>.zip
```

Version comes from `src/manifest.json`.

## Troubleshooting

**"Not logged in to Claude.ai"** - you're not signed in at claude.ai, or your session expired. Sign in and the widget will update on the next refresh (or hit the refresh icon).

**Widget doesn't appear below the composer** - give it a few seconds after the page loads; it waits for the composer to render. If it still doesn't show up after 30 seconds, open DevTools console and look for errors. File an issue with what you see.

**Percentages show "—"** - that metric isn't returning data for your account (common for Opus on plans without Opus access). Turn off the Opus bar in options, or ignore it.

**Wrong organization** (team accounts) - options page → "Clear cached organization". Next fetch will re-pick.

**Toolbar popup works but in-page widget is broken** - this was a bug in v1.0-1.1 where the content stylesheet didn't load into the shadow root. Update to v1.2+.

## Privacy

Everything stays local:

- No network requests outside `claude.ai`.
- No analytics, no tracking, no telemetry.
- No third-party servers.
- No session cookies are read by extension code - the browser carries your existing cookie on requests the same way it does for any normal page load.

The only data stored is your settings and the cached org ID/name, in `chrome.storage.local` on your machine.

Permissions the extension requests:

- `storage` - to save your settings.
- `host_permissions` for `https://claude.ai/*` - to call the usage endpoint.

That's it. No `<all_urls>`, no `tabs`, no `cookies`, no `webRequest`.

## Contributing

Bug reports, feature ideas, and PRs all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

Small asks:

- If it's a bug, please include your browser (Chrome/Edge/Brave/etc.) and version, and what you see in the DevTools console.
- If it's a feature, say what problem it solves before what you want built.

## Disclaimer

Not affiliated with, endorsed by, or sponsored by Anthropic. "Claude" is a trademark of Anthropic PBC. This extension uses undocumented endpoints on claude.ai that can change or break at any time. If that happens, open an issue.

## License

MIT. See [LICENSE](LICENSE).

## Credits

- X: [@crypto_apha](https://x.com/crypto_apha)

---

If this saved you from blowing past a weekly limit mid-sprint, a star on the repo goes a long way. Tell a friend who lives in Claude. Open an issue if it breaks.
