# Chayakada Bench

Every conversation. Every AI. One bench.

Chayakada Bench Phase 1 is a free, open-source, local-first desktop workspace for manually using multiple AI and social web accounts. Each account has its own UUID and isolated Electron browser partition:

```text
persist:account-<uuid>
```

Cookies, local storage, cache and site data stay in that account partition. Account metadata is stored locally as JSON in Electron's user-data directory. JSON was chosen for Phase 1 to avoid native SQLite build friction; SQLite remains the planned local database.

## Phase 1 does

- Add, rename, reorder, search, clear and delete accounts.
- Duplicate providers independently, for example Muse 1 and Muse 2.
- Built-in Muse, ChatGPT, Gemini, Grok, WhatsApp Web, Instagram, Facebook and custom HTTPS URL accounts.
- Manual login inside each isolated profile.
- Fast switching with a warm pool of up to 5 live views and LRU eviction.
- Back, forward, reload, home and current URL display.
- Restore account list and optionally last active account after restart.
- Export/import account metadata JSON without cookies, passwords, tokens or site data.
- Downloads through a native save dialog; downloaded files are never executed by Chayakada Bench.
- Settings for warm-pool size and restore-last-account.

## Phase 1 does not do

- No official WhatsApp/Instagram/Facebook API inbox yet.
- No automation, bulk messaging, auto-send, scraping or DOM automation.
- No cookie import/export, password collection, private provider protocols or limit-evasion features.
- No cloud sync, telemetry, analytics, account signup or paid service.
- No quota sync or group-agent execution yet.

WhatsApp Web, Instagram and Facebook are manual web sessions only in Phase 1.

## Run locally

Prerequisites: Node.js 20+ and npm. Package manager used for this build: **npm** because pnpm was unavailable in the build environment.

```bash
cd chayakada-bench
npm install
npm run dev
```

Production build and launch:

```bash
npm run build
npm start
```

Verification:

```bash
npm run typecheck
npm test
npm run build
```

## Security and privacy

- Log in manually. Chayakada Bench never asks for your password.
- Renderer uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Preload exposes a minimal IPC allowlist; main validates account IDs, URLs, settings and bounds.
- In-app navigation is restricted to each account's allowed hosts.
- External HTTPS links require confirmation before opening in the system browser.
- Camera, microphone, notifications, geolocation and other web permissions are denied by default in Phase 1.
- Certificate errors are blocked, never bypassed.
- Custom URLs must be public HTTPS; embedded credentials and local/private-network targets are rejected.
- Deleting or clearing an account targets only that account's partition.
- Export contains metadata only, never cookies/passwords/tokens/site data.

Provider websites may block embedded browsers or require system-browser OAuth. If login cannot complete inside Chayakada Bench, that is a known limitation; Chayakada Bench will not work around it with cookie import or private protocols.

## Known limitations

- Provider login compatibility is not guaranteed and must be tested per provider/OS.
- Permission-based features such as calls/camera/microphone are denied in Phase 1.
- Allowed-host lists are conservative; some auth redirects may be blocked visibly.
- No mobile app, sync, official Meta inbox, AI drafts or agent rooms yet.
- Unsigned local builds may show OS warnings if packaged later; Phase 1 is local source run/build only.

## Phase 2 direction

Official Meta APIs, unified inbox, human-approved AI drafts, agent rooms, self-host server, and optional hosted convenience while keeping local/self-host free.

## Licence

AGPL-3.0-only. See `LICENSE`. Contributions should use Developer Certificate of Origin sign-off (`git commit -s`) if a public repo is created later.
