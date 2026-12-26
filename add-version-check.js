const fs = require('fs');
const path = require('path');

const buildId = new Date().toISOString().replace(/[:.]/g, '-');
const versionFile = 'version.json';
const indexFile = 'index.html';

// 1. Write version.json
fs.writeFileSync(
  versionFile,
  JSON.stringify({ build: buildId, app: 'ramco-global-travel' }, null, 2) + '\n',
  'utf8'
);

// 2. Patch index.html with version watcher + update banner
let html = fs.readFileSync(indexFile, 'utf8');

const markerStart = '<!-- RAMCO_VERSION_WATCHER_START -->';
const markerEnd = '<!-- RAMCO_VERSION_WATCHER_END -->';

const watcherBlock = `${markerStart}
<meta name="ramco-build" content="${buildId}">
<div id="ramco-update-banner" style="display:none;position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:10000;background:#121212;color:#FAF7F2;border:1px solid #C88B66;border-radius:12px;padding:10px 14px;box-shadow:0 12px 30px rgba(0,0,0,0.35);align-items:center;gap:12px;font-size:13px;max-width:92vw;">
  <span>A newer RAMCO build is ready.</span>
  <button type="button" id="ramco-reload-btn" style="background:#C88B66;color:#121212;border:none;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;">Update Now</button>
</div>
<script id="ramco-version-watcher">
(function() {
  const CURRENT_BUILD = '${buildId}';
  let reloading = false;

  async function clearWorkersAndReload() {
    if (reloading) return;
    reloading = true;
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    } catch (_) {}
    const url = new URL(window.location.href);
    url.searchParams.set('v', Date.now().toString(36));
    window.location.replace(url.toString());
  }

  function showBanner() {
    const banner = document.getElementById('ramco-update-banner');
    const btn = document.getElementById('ramco-reload-btn');
    if (!banner) return;
    banner.style.display = 'flex';
    if (btn) btn.onclick = clearWorkersAndReload;
  }

  async function checkVersion() {
    try {
      const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.build && data.build !== CURRENT_BUILD) {
        showBanner();
      }
    } catch (_) {}
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkVersion();
  });
  window.addEventListener('focus', checkVersion);
  setTimeout(checkVersion, 2500);
  setInterval(checkVersion, 5 * 60 * 1000);
})();
</script>
${markerEnd}`;

if (html.includes(markerStart) && html.includes(markerEnd)) {
  const s = html.indexOf(markerStart);
  const e = html.indexOf(markerEnd) + markerEnd.length;
  html = html.slice(0, s) + watcherBlock + html.slice(e);
} else {
  const bodyEnd = html.lastIndexOf('</body>');
  if (bodyEnd === -1) {
    console.error('Could not find </body> in index.html');
    process.exit(1);
  }
  html = html.slice(0, bodyEnd) + watcherBlock + '\n' + html.slice(bodyEnd);
}

fs.writeFileSync(indexFile, html, 'utf8');

// 3. Add no-cache headers for Cloudflare Pages / Vercel if missing
if (!fs.existsSync('_headers')) {
  fs.writeFileSync(
    '_headers',
    '/index.html\n  Cache-Control: no-cache, no-store, must-revalidate\n/version.json\n  Cache-Control: no-cache, no-store, must-revalidate\n',
    'utf8'
  );
}

console.log('Generated version.json and patched index.html with build:', buildId);