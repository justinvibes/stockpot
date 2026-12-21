// Sync through the GitHub repo that also runs the daily scan.
// The token lives only in this browser's localStorage and is sent only to api.github.com.

export interface SyncConfig { repo: string; token: string; branch: string }

const KEY = 'stockpot.sync'
/** owner/repo baked in at build time by the deploy workflow. */
export const BUILT_REPO: string = import.meta.env.VITE_GH_REPO ?? ''

export function loadSync(): SyncConfig | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SyncConfig | null
    return c?.token && c.repo ? c : null
  } catch { return null }
}
export function saveSync(c: SyncConfig | null) {
  if (c) localStorage.setItem(KEY, JSON.stringify(c))
  else localStorage.removeItem(KEY)
}

const api = (c: SyncConfig, path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/repos/${c.repo}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${c.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers ?? {}),
    },
  })

const b64encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))
const b64decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), ch => ch.charCodeAt(0)))

export class SyncError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

function explain(status: number, need: 'Contents' | 'Actions' = 'Contents'): string {
  if (status === 401) return 'GitHub didn’t accept the token. It may have expired; create a new one in Settings.'
  if (status === 403) return `GitHub won’t let this token ${need === 'Contents' ? 'save your list' : 'start a scan'}. In the token’s settings on GitHub, set “${need}” to “Read and write”, then tap Try again.`
  if (status === 404) return 'Repo not found. Check the name, and that the token can see it.'
  return `GitHub returned an error (${status}). Try again in a minute.`
}

export async function readFile<T>(c: SyncConfig, path: string): Promise<{ data: T; sha: string } | null> {
  const res = await api(c, `/contents/${path}?ref=${c.branch}`)
  if (res.status === 404) return null
  if (!res.ok) throw new SyncError(explain(res.status), res.status)
  const body = await res.json() as { content: string; sha: string; encoding: string; download_url: string }
  // Files over 1 MB come back without inline content.
  const text = body.content ? b64decode(body.content) : await (await fetch(body.download_url, { cache: 'no-store' })).text()
  return { data: JSON.parse(text) as T, sha: body.sha }
}

export async function writeFile(c: SyncConfig, path: string, data: unknown, sha: string | undefined, message: string): Promise<string> {
  const res = await api(c, `/contents/${path}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: b64encode(JSON.stringify(data, null, 1) + '\n'), sha, branch: c.branch }),
  })
  if (!res.ok) throw new SyncError(res.status === 409 || res.status === 422 ? 'conflict' : explain(res.status), res.status)
  return ((await res.json()) as { content: { sha: string } }).content.sha
}

export async function startScan(c: SyncConfig): Promise<void> {
  const res = await api(c, `/actions/workflows/scan.yml/dispatches`, { method: 'POST', body: JSON.stringify({ ref: c.branch }) })
  if (!res.ok) throw new SyncError(explain(res.status, 'Actions'), res.status)
}

export interface ScanRun { status: string; conclusion: string | null; updated_at: string; html_url: string }
export async function latestScanRun(c: SyncConfig): Promise<ScanRun | null> {
  const res = await api(c, `/actions/workflows/scan.yml/runs?per_page=1`)
  if (!res.ok) return null
  const body = await res.json() as { workflow_runs: ScanRun[] }
  return body.workflow_runs[0] ?? null
}

export async function checkAccess(c: SyncConfig): Promise<string | null> {
  const res = await api(c, '')
  if (!res.ok) return explain(res.status)
  const body = await res.json() as { permissions?: { push?: boolean } }
  if (body.permissions && !body.permissions.push) return explain(403)
  return null
}
