import test from 'node:test';
import assert from 'node:assert/strict';
import { adminWallResponse, isAdminPath } from '../functions/_lib/admin_wall.js';
import { createSession } from '../functions/_runtime/admin.js';

const SECRET = 'test-secret-not-real';
const req = (path, cookie) => new Request('https://spryexecutiveos.com' + path, { headers: cookie ? { cookie } : {} });

test('every admin path is walled without a session', async () => {
  for (const p of ['/admin', '/admin/', '/admin.html', '/admin/index.html']) {
    const r = await adminWallResponse(req(p), { APP_SESSION_SECRET: SECRET });
    assert.equal(r.status, 401, p);
    const body = await r.text();
    assert.match(body, /type="password"/);
    assert.doesNotMatch(body, /Command Center|owned surfaces/);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
});

test('fails closed when the session secret is missing', async () => {
  const r = await adminWallResponse(req('/admin/'), {});
  assert.equal(r.status, 401);
});

test('a forged or foreign cookie is walled; a valid session passes', async () => {
  assert.equal((await adminWallResponse(req('/admin/', 'spry_admin=abc.def'), { APP_SESSION_SECRET: SECRET })).status, 401);
  const good = await createSession(SECRET);
  assert.equal(await adminWallResponse(req('/admin/', 'spry_admin=' + good), { APP_SESSION_SECRET: SECRET }), null);
  const other = await createSession('another-secret');
  assert.equal((await adminWallResponse(req('/admin/', 'spry_admin=' + other), { APP_SESSION_SECRET: SECRET })).status, 401);
});

test('public pages are never walled', async () => {
  for (const p of ['/', '/administrator-tips', '/about.html', '/api/admin/login']) assert.equal(isAdminPath(p), false, p);
  assert.equal(await adminWallResponse(req('/'), { APP_SESSION_SECRET: SECRET }), null);
});

test('coded letters, doubled slashes and capitals do not get round the wall', async () => {
  for (const p of ['/%61dmin', '/%61dmin/', '//admin', '//admin/', '/admin%2f', '/admin%2findex.html', '/admin%2ehtml',
    '/%2561dmin', '/x/..%2fadmin', '/admin%5cindex.html', '/ADMIN/', '/%41dmin']) {
    const r = await adminWallResponse(req(p), { APP_SESSION_SECRET: SECRET });
    assert.equal(r?.status, 401, p);
    assert.doesNotMatch(await r.text(), /Command Center|owned surfaces/, p);
  }
  for (const p of ['/api/%61dmin/login', '/administrator%2dtips', '/blog/admin', '/100%', '/%E2%9C%93']) assert.equal(isAdminPath(p), false, p);
});
