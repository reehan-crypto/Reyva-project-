// Builds a single-file web preview of the app (preview/index.html) with every script,
// image and font inlined, so it can be opened from any URL or sub-path.
// Usage: npm run preview:web
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist-web');
const outDir = path.join(root, 'preview');

execSync(`npx expo export --platform web --output-dir ${dist} --clear`, {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_OFFLINE: '1' },
});

const mime = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });

const files = walk(dist);
const dataUri = (file) =>
  `data:${mime[path.extname(file)] ?? 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)];
for (const [tag, src] of scripts) {
  let js = fs.readFileSync(path.join(dist, src), 'utf8');
  for (const f of files) {
    const ext = path.extname(f);
    if (!mime[ext]) continue;
    const url = '/' + path.relative(dist, f).split(path.sep).join('/');
    if (js.includes(url)) js = js.split(`"${url}"`).join(JSON.stringify(dataUri(f)));
  }
  // Keep "</script>" sequences inside the bundle from closing the inline tag.
  // The export loads scripts with "defer"; inline scripts go at the end of <body> instead.
  html = html.replace(tag, '');
  html = html.replace(
    '</body>',
    () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script></body>`,
  );
}
html = html.replace(/<link rel="icon"[^>]*>/, '');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'app.html'), html);
fs.writeFileSync(path.join(outDir, 'index.html'), wrapper());
console.log(`preview/app.html: ${(html.length / 1024 / 1024).toFixed(1)} MB`);

// Phone-sized frame around the app: on a computer the app runs at the kit's 412 × 917
// size, scaled to fit; on a phone it fills the screen.
function wrapper() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reyva preview</title>
<meta name="claude:search" content="Interactive preview of the Reyva dating app running in a phone-sized frame. Watch the intro animation, then tap through the screens built so far. A replay button restarts the app.">
<style>
:root{color-scheme:light dark;--bg:light-dark(#ece9f2,#131118);--ink:light-dark(#1d1a24,#ece9f2)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:15px/1.4 system-ui,sans-serif}
main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px}
.phone{width:412px;height:917px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 10px #000,0 24px 60px #0006;transform-origin:center;flex:none}
iframe{border:0;width:412px;height:917px;display:block}
main .bar{display:flex;gap:10px}
button{font:inherit;padding:10px 18px;min-height:44px;border-radius:22px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer}
button:focus-visible{outline:2px solid #800080;outline-offset:2px}
@media (max-width:500px){main{padding:0;gap:0}.phone{width:100vw;height:100dvh;border-radius:0;box-shadow:none;transform:none!important}iframe{width:100vw;height:100dvh}.bar{display:none!important}}
</style>
</head>
<body>
<main>
<div class="phone" id="phone"><iframe id="app" src="app.html" title="Reyva app"></iframe></div>
<div class="bar"><button id="replay" type="button">Replay intro</button><button id="signout" type="button">Sign out and restart</button></div>
</main>
<script>
{
  const phone = document.getElementById('phone');
  const fit = () => {
    if (innerWidth <= 500) return;
    const s = Math.min(1, (innerHeight - 110) / 917, (innerWidth - 40) / 412);
    phone.style.transform = 'scale(' + s + ')';
    phone.style.margin = (-(917 * (1 - s)) / 2) + 'px ' + (-(412 * (1 - s)) / 2) + 'px';
  };
  addEventListener('resize', fit);
  fit();
  document.getElementById('replay').addEventListener('click', () => {
    document.getElementById('app').src = 'app.html';
  });
  // Every reload starts signed out; this also clears any saved preview session.
  document.getElementById('signout').addEventListener('click', () => {
    try { localStorage.removeItem('reyva.demoUser'); } catch (e) {}
    document.getElementById('app').src = 'app.html';
  });
}
</script>
</body>
</html>
`;
}
