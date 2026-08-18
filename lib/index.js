/**
 * dsh-archive-sessions — host half.
 *
 * Registers three exact HTTP routes on the webServer that the client bundle
 * (lib/client.js) calls:
 *
 *   POST   /archive-do         { sessionId }  → durably archive a session
 *   POST   /archive-restore    { sessionId }  → remove a session from the
 *                                                registry-global archive set
 *   GET    /archive-preview?sessionId=...      → recent text content preview
 *
 * Archiving uses the same durable write path as the runtime's own
 * `workspaceRegistry.archiveSession`. Restoring goes through the live
 * workspace domain global (storageDomain.get('workspace').global.set), which
 * is the exact write path the registry uses — it persists immediately and the
 * web client is updated live via the host's `host/archived-sessions-changed`
 * frame. Note: the host-side in-memory registry index only re-syncs on a dsh
 * web restart, so a restart after restoring fully finalizes it.
 */
export const name = 'dsh-archive-sessions'
export const inject = ['webServer', 'workspaceRegistry']

export function apply(ctx) {
  const registry = ctx.workspaceRegistry

  const readBody = (req) => new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 1e6) { req.destroy(); reject(new Error('request body too large')) }
    })
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}) } catch (e) { reject(e) }
    })
    req.on('error', reject)
  })

  const json = (res, code, obj) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify(obj))
  }

  const getDomain = () => {
    const sd = ctx.get('storageDomain')
    if (sd === undefined) return undefined
    return sd.get('workspace')
  }

  const disposeDo = ctx.webServer.register({
    kind: 'exact',
    path: '/archive-do',
    handler: async (req, res) => {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method not allowed' })
      try {
        const body = await readBody(req)
        const id = body && body.sessionId
        if (!id) return json(res, 400, { ok: false, error: 'missing sessionId' })
        await registry.archiveSession(String(id))
        return json(res, 200, { ok: true })
      } catch (e) {
        return json(res, 500, { ok: false, error: String((e && e.message) || e) })
      }
    }
  })

  const disposeRestore = ctx.webServer.register({
    kind: 'exact',
    path: '/archive-restore',
    handler: async (req, res) => {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method not allowed' })
      try {
        const body = await readBody(req)
        const id = body && body.sessionId
        if (!id) return json(res, 400, { ok: false, error: 'missing sessionId' })
        const domain = getDomain()
        if (!domain) return json(res, 500, { ok: false, error: 'workspace domain unavailable' })
        const g = domain.global.get()
        if (!g || !Array.isArray(g.archivedSessionIds)) return json(res, 500, { ok: false, error: 'no archive state' })
        if (!g.archivedSessionIds.includes(id)) return json(res, 200, { ok: true, note: 'already-not-archived' })
        const next = Object.assign({}, g, { archivedSessionIds: g.archivedSessionIds.filter((x) => x !== id) })
        await domain.global.set(next)
        return json(res, 200, { ok: true })
      } catch (e) {
        return json(res, 500, { ok: false, error: String((e && e.message) || e) })
      }
    }
  })

  const disposePreview = ctx.webServer.register({
    kind: 'exact',
    path: '/archive-preview',
    handler: async (req, res) => {
      try {
        const u = new URL(req.url, 'http://dsh')
        const id = u.searchParams.get('sessionId')
        if (!id) return json(res, 400, { ok: false, error: 'missing sessionId' })
        const query = ctx.get('sessionQuery')
        if (query === undefined) return json(res, 200, { ok: true, messages: [], error: 'sessionQuery unavailable' })
        const events = (await query.listEvents(id)) || []
        const texts = []
        for (const ev of events) {
          const d = ev && ev.data
          if (!d) continue
          let content
          if (ev.type === 'user/message') content = d.content
          else if (ev.type === 'assistant/message') content = d.message && d.message.content
          else continue
          if (!Array.isArray(content)) continue
          for (const b of content) {
            if (b && b.type === 'text' && typeof b.text === 'string') {
              texts.push(b.text)
              if (texts.length >= 10) break
            }
          }
          if (texts.length >= 10) break
        }
        return json(res, 200, { ok: true, messages: texts.map((t) => String(t)) })
      } catch (e) {
        return json(res, 500, { ok: false, error: String((e && e.message) || e) })
      }
    }
  })

  return () => { disposeDo(); disposeRestore(); disposePreview() }
}
