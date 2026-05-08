# Changelog

All notable changes to this project will be documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project tries to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-04-20

### Fixed
- Widget below the composer rendered as unstyled plain HTML for some users. The shadow-DOM stylesheet is now inlined instead of linked externally, which was failing silently under strict CSPs.

### Changed
- `content.css` is no longer shipped as a separate file; it's embedded in `content.js`. Simpler, more reliable.
- Watch `<html>` class/attribute changes so widget recolors live when Claude's theme toggles.

## [1.1.0] - 2026-04-20

### Fixed
- Percentages were always 0% because the response field is `utilization`, not `utilization_pct`. Now reads both.

### Added
- Toolbar popup with the same three bars.
- Options page: refresh interval, warn/danger thresholds, Opus toggle, clear cached org.
- Shadow DOM isolation so page CSS can't leak in.
- Refresh-on-tab-focus.

### Changed
- Progress fill switched to Claude's native blue (matches Settings → Usage).
- Smarter error messages: "Not logged in", "API returned 5xx", etc.
- Bust org cache once on HTTP error before giving up (handles stale orgs on team accounts).

## [1.0.0] - 2026-04-20

Initial release. Three bars below the composer. Works with your existing Claude login.
