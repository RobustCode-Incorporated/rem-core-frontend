import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { backendHost, handle } from '../api/preview-proxy.js'

const HOST = 'rem-core-backend-git-feat-drc-ready-robust-codes-projects.vercel.app'
const env = { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'feat/drc-ready', BACKEND_PREVIEW_BYPASS_SECRET: 's3cret' }
const never = () => assert.fail('no request must leave')
const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))

// First rewrite that applies to a host, as Vercel evaluates it (anchored expressions).
const route = (host) => rewrites.find((r) =>
  r.source === '/api/:path*'
  && (r.has || []).every((c) => new RegExp(`^${c.value}$`).test(host))
  && !(r.missing || []).some((c) => new RegExp(`^${c.value}$`).test(host))).destination

test('production : les domaines gardent exactement la même destination', () => {
  for (const host of ['erp.robust-code.com', 'rem-core-frontend.vercel.app', 'rem-core-frontend-robust-codes-projects.vercel.app', 'rem-core-frontend-git-main-robust-codes-projects.vercel.app']) {
    assert.equal(route(host), 'https://rem-core-backend.vercel.app/api/:path*', host)
  }
})

test('aperçus : jamais la production', () => {
  for (const host of ['rem-core-frontend-git-feat-drc-ready-robust-codes-projects.vercel.app', 'rem-core-frontend-abc123xyz-robust-codes-projects.vercel.app']) {
    assert.equal(route(host), '/api/preview-proxy?__path=:path*', host)
  }
})

test('adresse du serveur de test : même branche, jamais main, jamais devinée', () => {
  assert.equal(backendHost('feat/drc-ready'), HOST)
  for (const b of ['main', 'MAIN', 'master', 'production', '', undefined, 'feat/a-very-long-branch-name']) assert.equal(backendHost(b), null)
})

test('fermé sans réglage, hors aperçu et sur main', async () => {
  const request = () => new Request('https://x.vercel.app/api/products')
  for (const [change, code] of [
    [{ BACKEND_PREVIEW_BYPASS_SECRET: undefined }, 'PREVIEW_NOT_CONFIGURED'], [{ VERCEL_ENV: 'production' }, 'PREVIEW_ONLY'],
    [{ VERCEL_ENV: undefined }, 'PREVIEW_ONLY'], [{ VERCEL_GIT_COMMIT_REF: 'main' }, 'PREVIEW_NO_BACKEND']
  ]) {
    const r = await handle(request(), { ...env, ...change }, never)
    assert.deepEqual([r.status, (await r.json()).code], [503, code])
  }
})

test('transmet la demande à la même branche, sans cookie, et ne renvoie pas le secret', async () => {
  let seen
  const r = await handle(new Request('https://x.vercel.app/api/sales/documents?all=true&__path=sales/documents', {
    method: 'POST', body: '{"a":1}', headers: { authorization: 'Bearer t', cookie: '_vercel_jwt=x', 'content-type': 'application/json', 'x-idempotency-key': 'k' }
  }), env, async (url, init) => {
    seen = { url: String(url), ...init }
    return Response.json({ ok: true }, { status: 201, headers: { 'set-cookie': 'a=b' } })
  })
  assert.equal(seen.url, `https://${HOST}/api/sales/documents?all=true`)
  assert.equal(seen.redirect, 'manual')
  assert.equal(new TextDecoder().decode(seen.body), '{"a":1}')
  assert.deepEqual([seen.headers.get('authorization'), seen.headers.get('x-idempotency-key'), seen.headers.get('cookie')], ['Bearer t', 'k', null])
  assert.equal(seen.headers.get('x-vercel-protection-bypass'), 's3cret')
  assert.equal(r.status, 201)
  assert.ok(!JSON.stringify([...r.headers]).includes('s3cret') && !r.headers.get('set-cookie'))
})

test('un chemin piégé ne sort pas du serveur de test', async () => {
  for (const path of ['//evil.example/x', '../../x', 'https://evil.example', '@evil.example/']) {
    await handle(new Request(`https://x.vercel.app/api/y?__path=${encodeURIComponent(path)}`), env, async (url) => {
      assert.equal(new URL(url).host, HOST)
      return Response.json({})
    })
  }
})

test('serveur de test absent, protégé ou muet : message clair', async () => {
  const go = async (send) => (await (await handle(new Request('https://x.vercel.app/api/y'), env, send)).json()).code
  assert.equal(await go(async () => new Response('', { status: 404, headers: { 'x-vercel-error': 'DEPLOYMENT_NOT_FOUND' } })), 'PREVIEW_NO_BACKEND')
  assert.equal(await go(async () => new Response(null, { status: 302, headers: { location: 'https://vercel.com/sso-api?url=x' } })), 'PREVIEW_PROTECTED')
  assert.equal(await go(async () => new Response('<html>', { status: 401, headers: { 'content-type': 'text/html' } })), 'PREVIEW_PROTECTED')
  assert.equal(await go(async () => { throw new Error('down') }), 'PREVIEW_UNREACHABLE')
})
