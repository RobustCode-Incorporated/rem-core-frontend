// Previews only (vercel.json sends their /api calls here; the production domains never come here).
// A preview talks to the backend preview of the same branch, never to production. Without one it answers
// an error that says why: it never falls back to another backend.
//
// Setting: BACKEND_PREVIEW_BYPASS_SECRET, on the Preview environment only = the "Protection Bypass for
// Automation" secret of the rem-core-backend project. Without it, previews stay closed.

const PREFIX = 'rem-core-backend-git-'
const SUFFIX = '-robust-codes-projects'
const REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'accept-language', 'x-idempotency-key']
const RESPONSE_HEADERS = ['content-type', 'cache-control', 'content-disposition', 'location']

// Address Vercel gives to the latest preview of a branch, or null when it cannot be known.
export function backendHost(branch) {
  const slug = String(branch || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!slug || ['main', 'master', 'production'].includes(slug)) return null
  const label = `${PREFIX}${slug}${SUFFIX}`
  // Vercel shortens longer names with a hash that cannot be guessed.
  return label.length <= 63 ? `${label}.vercel.app` : null
}

const refuse = (code, error) => Response.json({ code, error, message: error }, { status: 503, headers: { 'cache-control': 'no-store' } })

export async function handle(request, env = process.env, send = fetch) {
  if (env.VERCEL_ENV !== 'preview') return refuse('PREVIEW_ONLY', 'Cette adresse ne sert que les versions de test.')
  const branch = env.VERCEL_GIT_COMMIT_REF
  const host = backendHost(branch)
  if (!host) {
    return refuse('PREVIEW_NO_BACKEND', `Version de test : pas de serveur de test pour la branche « ${branch || '?'} » (nom absent, principal, ou de plus de 20 caractères).`)
  }
  const secret = env.BACKEND_PREVIEW_BYPASS_SECRET
  if (!secret) {
    return refuse('PREVIEW_NOT_CONFIGURED', 'Version de test non reliée à un serveur de test : la variable BACKEND_PREVIEW_BYPASS_SECRET manque. La production n’est jamais utilisée à la place.')
  }

  const url = new URL(request.url)
  const path = (url.searchParams.get('__path') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+/, '')
  url.searchParams.delete('__path')
  const target = new URL(`https://${host}/`)
  target.pathname = `/api/${path}`
  target.search = url.searchParams.toString()
  if (target.host !== host || !target.pathname.startsWith('/api/')) return refuse('PREVIEW_BAD_PATH', 'Adresse invalide.')

  const headers = new Headers({ 'x-vercel-protection-bypass': secret })
  for (const name of REQUEST_HEADERS) if (request.headers.get(name)) headers.set(name, request.headers.get(name))
  let answer
  try {
    answer = await send(target, {
      method: request.method, headers, redirect: 'manual',
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer()
    })
  } catch {
    return refuse('PREVIEW_UNREACHABLE', `Le serveur de test de la branche « ${branch} » ne répond pas.`)
  }
  if (answer.headers.get('x-vercel-error')) {
    return refuse('PREVIEW_NO_BACKEND', `Aucun serveur de test pour la branche « ${branch} » : poussez la même branche dans rem-core-backend.`)
  }
  if (/^https:\/\/vercel\.com\//.test(answer.headers.get('location') || '') || (answer.status === 401 && !/json/.test(answer.headers.get('content-type') || ''))) {
    return refuse('PREVIEW_PROTECTED', 'Le serveur de test refuse l’accès : BACKEND_PREVIEW_BYPASS_SECRET n’est pas le bon secret.')
  }
  const out = new Headers({ 'x-rem-backend': host })
  for (const name of RESPONSE_HEADERS) if (answer.headers.get(name)) out.set(name, answer.headers.get(name))
  return new Response([204, 304].includes(answer.status) ? null : answer.body, { status: answer.status, headers: out })
}

const run = (request) => handle(request)
export { run as GET, run as POST, run as PUT, run as PATCH, run as DELETE }
