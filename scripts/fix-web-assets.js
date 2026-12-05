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
