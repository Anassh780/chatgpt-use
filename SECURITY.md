# Security Policy

## Supported versions

Only the latest released version gets security fixes. Older versions won't be patched.

## Reporting a vulnerability

Please don't file security issues in the public tracker. Report them privately via GitHub's security advisory feature for this repo, or email the repo owner (see profile).

I'll try to respond within 72 hours, and if the issue is valid, ship a fix as quickly as I can (usually within a week for the extension code; faster for critical issues).

## Threat model

This extension:

- Only talks to `claude.ai`.
- Only stores settings and a cached org ID locally.
- Does not read cookies or auth tokens programmatically - the browser carries your session cookie on fetches the same way it does for page navigation.
- Does not execute remote code, inject scripts into pages beyond claude.ai, or communicate with third parties.

The main risks worth thinking about:

1. **Claude changing its API** - the extension could stop working or display wrong data. This isn't a security issue but is worth reporting as a bug.
2. **A malicious page impersonating claude.ai** - the extension only runs on `https://claude.ai/*`, so this requires DNS hijacking or similar. The browser would flag that before the extension did anything.
3. **Local data exposure** - settings and cached org ID are in `chrome.storage.local`. Not encrypted. Don't install this on a shared machine with an account you care about.

If you find something beyond these, please report it.
