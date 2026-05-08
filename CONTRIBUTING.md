# Contributing

Thanks for thinking about contributing. A few ground rules to keep things smooth.

## Before you start

- For bugs, open an issue first with reproduction steps so we can confirm it's actually a bug and not, say, claude.ai changing an API shape (which will happen eventually).
- For features, open an issue describing the problem you're trying to solve. I'd rather discuss direction before you spend time on a PR that goes somewhere I wouldn't merge.
- For typo fixes, style tweaks, or small doc improvements, just open the PR.

## Dev setup

No build step, no npm dependencies, no framework. Clone the repo and load `src/` as an unpacked extension in Chrome.

```bash
git clone https://github.com/YOUR_USERNAME/claude-usage-tracker.git
cd claude-usage-tracker
```

Then:

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Click "Load unpacked" and pick the `src/` folder.
4. Open claude.ai.
5. Edit files, hit the reload icon on the extension card, refresh claude.ai.

## Code style

- No framework, no build, no transpilation. Keep it that way. If you find yourself wanting webpack, stop and reconsider.
- 2-space indent, single quotes, semicolons.
- Prefer `const` over `let`. Don't use `var`.
- Comments for anything non-obvious. Skip "adds two numbers" style comments.
- Keep dependencies at zero. The extension should stay small enough to audit end-to-end in one sitting.

## Testing

There's no test framework (see above re: zero dependencies). Manual testing is fine for now, but please be honest in the PR about what you tested:

- Which browser(s)?
- Pro/Max/Team account?
- Light and dark theme?
- Did the widget survive SPA navigation between chats?

If you break something obvious I'll notice in review.

## Commit messages

Short, imperative, lowercase first letter, no period. Match the existing history:

```
fix: widget not mounting on new-chat route
add: rank priorities option in settings
docs: clarify troubleshooting section
```

## PR checklist

- [ ] Opened an issue first (unless trivial)
- [ ] Manually tested the change
- [ ] Updated CHANGELOG.md under `## [Unreleased]`
- [ ] Bumped `version` in `src/manifest.json` if user-facing
- [ ] No new permissions added without justification in the PR description

## What I'm unlikely to merge

- New permissions unless strongly justified. Keeping the permission set minimal is a feature.
- Analytics, telemetry, or any phone-home behavior.
- A build system. The simplicity is the point.
- Features that only work for one specific plan tier without graceful degradation for others.

## Reporting security issues

Please don't file them as public issues. Email instead (see repo owner profile). Or if you can't find an email, open a **private** security advisory in GitHub.
