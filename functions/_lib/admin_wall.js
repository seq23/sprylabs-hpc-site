/**
 * Admin wall (23 Dec 2026, security scan finding): /admin/ is a static page with the
 * operations numbers baked in, served to anyone. Its actions were already behind a
 * session (functions/api/admin/action.js answers 401), but the page itself was not.
 * Without a valid spry_admin session, every /admin path gets a small sign-in page
 * instead (POST /api/admin/login, then reload). Fails closed: no APP_SESSION_SECRET
 * means the sign-in page, never the data.
 */
import { validSession } from '../_runtime/admin.js';

/**
 * The path the way the page store reads it. The store decodes %61 to "a" and drops doubled
 * slashes, but `new URL().pathname` keeps both, so /%61dmin, //admin and /admin%2f used to
 * reach the page with no session (found 23 Dec, fixed 25 Dec 2026).
 */
function storePath(pathname) {
  let path = pathname;
  for (let last = null; path !== last;) {
    last = path;
    path = path.replace(/%([0-7][0-9a-f])/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }
  const parts = [];
  for (const part of path.toLowerCase().split(/[\\/]+/)) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts;
}

export function isAdminPath(pathname) {
  return /^admin(\.html)?$/.test((storePath(pathname)[0] ?? '').trim());
}

const SIGN_IN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in</title><style>body{font:16px system-ui,sans-serif;max-width:360px;margin:15vh auto;padding:0 16px}input,button{font:inherit;width:100%;padding:12px;margin:8px 0;box-sizing:border-box}</style></head><body><h1>Admin sign in</h1><form id="f"><label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required><button type="submit">Sign in</button><p id="m" role="status"></p></form><script>document.getElementById('f').addEventListener('submit',async e=>{e.preventDefault();const r=await fetch('/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:document.getElementById('p').value})});if(r.ok){location.href='/admin/';}else{const b=await r.json().catch(()=>({}));document.getElementById('m').textContent=b.error||'Sign in failed.';}});</script></body></html>`;

export async function adminWallResponse(request, env) {
  if (!isAdminPath(new URL(request.url).pathname)) return null;
  const secret = env?.APP_SESSION_SECRET;
  if (secret && await validSession(request, secret)) return null;
  return new Response(SIGN_IN, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}
