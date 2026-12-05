const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist-web');
const oldAssetsDir = path.join(distDir, 'assets', 'node_modules');
const newAssetsDir = path.join(distDir, 'assets', 'vendor');

if (fs.existsSync(oldAssetsDir)) {
  if (fs.existsSync(newAssetsDir)) {
    fs.rmSync(newAssetsDir, { recursive: true, force: true });
  }
  fs.renameSync(oldAssetsDir, newAssetsDir);
  console.log('Moved dist-web/assets/node_modules -> dist-web/assets/vendor');
}

function walkAndReplace(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAndReplace(fullPath);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.html')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes('/assets/node_modules/')) {
        fs.writeFileSync(
          fullPath,
          content.replaceAll('/assets/node_modules/', '/assets/vendor/'),
          'utf8'
        );
      }
    }
  }
}

walkAndReplace(distDir);
console.log('Rewrote /assets/node_modules/ references to /assets/vendor/');

// ---- Installable home-screen app (iPhone Safari "Add to Home Screen") ----
const iconSrc = path.join(__dirname, '..', 'assets', 'icon.png');
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon.png'));
}

const manifest = {
  name: 'Expense Tracker',
  short_name: 'Expenses',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#F9FAFB',
  theme_color: '#6366F1',
  icons: [{ src: '/apple-touch-icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
};
fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/<meta name="viewport"[^>]*>/i, '');
  const tags = [
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
    '<meta name="theme-color" content="#6366F1" />',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
    '<meta name="apple-mobile-web-app-title" content="Expenses" />',
    '<link rel="manifest" href="/manifest.json" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
    '<script src="https://accounts.google.com/gsi/client" async defer></script>',
  ];
  if (!html.includes('apple-mobile-web-app-capable')) {
    html = html.replace('</head>', tags.join('\n') + '\n</head>');
  }
  fs.writeFileSync(indexPath, html, 'utf8');
  console.log('Injected iPhone home-screen meta tags into index.html');
}
