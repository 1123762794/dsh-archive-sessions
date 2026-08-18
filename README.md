# dsh-archive-sessions

An **archived-session management panel** for the DeepSeek Harness Web UI.

Adds an "归档会话" (Archived Sessions) page to the **settings** panel for managing archived (hidden) sessions:

- **Archived**: lists every currently-archived session — **view** its recent conversation content or **restore** it back to the sidebar.
- **All**: lists every session with its archive state — one-click **archive** (hide from the sidebar).

The list is driven by the shell's own live snapshots (`useSessions` / `useWorkspaces`), the same source the sidebar uses, so it is always populated and updates live after an archive/restore — no manual refresh.

> Why this plugin: DSH only exposes "archive" (sidebar context menu). Archived sessions are hidden from every grouped view and there is **no built-in way to see or restore them**. This plugin fills that gap.

## Features

- New "归档会话" settings page (`settings.section`, additive, own id — never replaces an existing page).
- **Archived / All** tabs with live counts.
- Each row: title (or workspace/id fallback), workspace path, session id.
- Actions: **View** (read the session's recent text content), **Archive**, **Restore**.
- Fully reactive — actions reflect immediately.

## Install

### From GitHub (this repo)

```bash
dsh plugin --profile web add github:1123762794/dsh-archive-sessions
```

Then **restart `dsh web` once** so the bundle layer loads. The panel appears under **Settings → 归档会话**.

### Manual (edit profile files)

1. Add the dependency:

```jsonc
// ~/.dsh/profiles/web/package.json
{
  "dependencies": {
    "dsh-archive-sessions": "github:1123762794/dsh-archive-sessions"
  }
}
```

2. Add the plugin row (this repo ships its own `cordis.patch.yml` — either merge its row into your profile's `cordis.patch.yml`, or install via the `dsh plugin` command above):

```yaml
# ~/.dsh/profiles/web/cordis.patch.yml
- insert:
    - id: dsh-archive-sessions
      name: dsh-archive-sessions
```

3. `pnpm install` in the profile directory, then restart `dsh web`.

## How it works

| Layer | File | What it does |
| --- | --- | --- |
| Host | `lib/index.js` | Registers `POST /archive-do` (archive), `POST /archive-restore` (restore), `GET /archive-preview` (view content) on the `webServer`; archiving uses the same durable path as `workspaceRegistry.archiveSession`, restoring writes the `workspace` domain global via `storageDomain` |
| Client | `lib/client.js` | Hand-written bundle (`window.__ModuleLoader__.load`) registering the "归档会话" page in `settings.section`; list from `useSessions`/`useWorkspaces`, actions call the routes via `fetch` |
| Bundle | `cordis.patch.yml` | The loader row that mounts both halves |

**On "restore"**: DSH's public API only exposes archiving (`archiveSession`) — there is no un-archive method. This plugin opens the `workspace` domain through `storageDomain` and removes the session id from the global `archivedSessionIds` set — the exact write path the runtime itself uses for `archiveSession`, so it **persists immediately** and the web client gets a `host/archived-sessions-changed` frame to **restore the display live**. One caveat: the host registry's in-memory index only fully re-syncs on the next `dsh web` restart (after which the restore stays permanently, without flapping back).

## Compatibility

- DeepSeek Harness `0.1.0-rc.6` (web profile).
- Uses the host `workspaceRegistry` / `storageDomain` / `sessionQuery` services (all DSH core services).

## Development

The client bundle is hand-written in the standard wire format — no build step:

```bash
node --check lib/index.js
node --check lib/client.js
```

## License

MIT
