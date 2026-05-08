# Development notes

Rough notes on how the extension is put together. Not exhaustive, just the non-obvious stuff I'd want to know if I were coming to this cold.

## Architecture

Three moving parts:

```
  claude.ai page                 service worker              toolbar/options
  ──────────────                 ──────────────              ───────────────
  content.js         ◄────►      background.js      ◄────►   popup.js
  (injects widget)               (fetches API,              options.js
                                  caches org)
```

Everything is vanilla JS, no framework, no build step. You can load `src/` as an unpacked extension and edit files in place.

### background.js

The service worker is the only thing that talks to claude.ai. It:

1. Discovers your org ID once, via `GET /api/organizations`. Picks the first org with the `chat` capability, falls back to the first org listed.
2. Caches the org for 24h in `chrome.storage.local`.
3. Fetches `/api/organizations/{org_id}/usage` on demand.
4. If the usage call returns a non-4xx error, busts the cached org once and retries (handles the case where a user left a team).
5. Returns a normalized shape to any caller (popup or content script).

The `sessionKey` cookie is carried automatically by the browser because we have `host_permissions` for `claude.ai` and we do `credentials: 'include'` on fetches. The extension never touches the cookie itself.

### content.js

Injects the widget as a child of `document.documentElement`, as a Shadow DOM host, positioned as the next sibling of Claude's composer wrapper.

Key things that are non-obvious:

- **CSS is inlined.** The widget styles are a template string inside `content.js`, injected as a `<style>` tag in the shadow root. An earlier version loaded `content.css` via `<link rel="stylesheet">` and it silently failed to apply for some users (possibly a CSP quirk with extension-origin stylesheets in Shadow DOM). Inlining made it 100% reliable. Don't revert this.
- **Shadow DOM.** Keeps Claude's CSS from leaking into our widget and vice versa. Without it, you'll get weird side effects when claude.ai updates its styles.
- **MutationObserver for remount.** Claude is a SPA. Navigation between chats can tear down the composer wrapper, which nukes our widget. The observer re-runs `ensureMounted()` whenever the DOM changes.
- **Retry window on first load.** The composer can take a beat to render. We retry mounting every 800ms for the first 30-60s after load, then give up (no point spinning forever if the user is on a non-chat page).
- **Theme detection.** We look for `html.dark`, `html[data-theme="dark"]`, `html[data-mode="dark"]`, and `prefers-color-scheme`. A second MutationObserver watches `<html>` attributes so the widget recolors live when the theme toggles.

### popup.js and options.js

Both talk to `background.js` via `chrome.runtime.sendMessage`. Same data flow as the content script, just rendered differently.

## API shape

The claude.ai usage endpoint returns:

```json
{
  "five_hour":       { "utilization": 34, "resets_at": "2026-04-20T18:00:00Z" },
  "seven_day":       { "utilization": 72, "resets_at": "2026-04-24T04:00:00Z" },
  "seven_day_opus":  { "utilization": 93, "resets_at": "2026-04-26T12:00:00Z" }
}
```

Two gotchas:

- The field is `utilization` (not `utilization_pct` despite what some older docs say). v1.0 of this extension read `utilization_pct` and always showed 0%. If you find yourself adding fallback logic here, read both.
- Blocks can be `null` or missing on plans that don't have that allowance (e.g. Opus on Free/Pro). `normalizeBlock()` in background.js handles this.

## Where things might break

1. **Endpoint rename.** If Anthropic renames `/api/organizations/{id}/usage`, the extension breaks. Low probability, but it's undocumented so there's no guarantee.
2. **Response shape change.** Same risk.
3. **Composer DOM.** We find the composer by walking up from `div[contenteditable="true"][role="textbox"]` (or `.ProseMirror`) to the nearest `<form>` or `<fieldset>`. If claude.ai restructures the composer significantly, `findComposerWrapper()` will need updating.
4. **Organization detection.** If a user has many orgs and none have `chat` capability listed, we fall back to the first org, which might be wrong. Options page has a "Clear cached org" button as an escape hatch.

## Building a release

```bash
./scripts/build.sh
# writes dist/claude-usage-tracker-v<version>.zip
```

No other steps. CI builds the same zip when you push a `v*` tag.

## Release checklist

1. Update `CHANGELOG.md` (move `Unreleased` entries into a new version heading).
2. Bump `version` in `src/manifest.json`.
3. Commit: `release: v1.x.y`.
4. Tag: `git tag v1.x.y && git push --tags`.
5. CI builds and attaches the zip to a GitHub release.
