const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const defaultOrigin = vercelHost
  ? `https://${vercelHost}`
  : 'https://prasath0405.github.io/Portfolio';
const SITE_ORIGIN = (process.env.SITE_URL || defaultOrigin).replace(/\/+$/, '');

const HTML_FILES = [
  'index.html',
  'about.html',
  'work.html',
  'how-we-work.html',
  'contact.html',
  'industries.html'
];

const ROOT_ASSETS = [
  'studio-footer.css',
  'favicon.ico',
  'icon.png',
  'apple-icon.png',
  'robots.txt',
  'sitemap.xml'
];

const ROUTE_MAP = new Map([
  ['/', './index.html'],
  ['/about', './about.html'],
  ['/work', './work.html'],
  ['/how-we-work', './how-we-work.html'],
  ['/contact', './contact.html'],
  ['/industries', './industries.html']
]);

function copyRecursive(src, dest, filterFn = () => true) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry), filterFn);
    }
  } else if (filterFn(src)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function rewriteRoutePath(rawPath) {
  if (!rawPath.startsWith('/')) return rawPath;
  const [pathname, hash = ''] = rawPath.split('#');
  const suffix = hash ? `#${hash}` : '';
  if (ROUTE_MAP.has(pathname)) {
    return `${ROUTE_MAP.get(pathname)}${suffix}`;
  }
  return `.${rawPath}`;
}

function normalizeHtmlForStaticHosting(html) {
  let out = html;

  // Replace localhost canonical / OG URLs with GitHub Pages origin
  out = out.replace(/http:\/\/localhost:3000\/(about|work|how-we-work|contact|industries)(#[^"']*)?/g, (_, page, hash = '') => {
    return `${SITE_ORIGIN}/${page}.html${hash}`;
  });
  out = out.replace(/http:\/\/localhost:3000\//g, `${SITE_ORIGIN}/`);
  out = out.replace(/http:\/\/localhost:3000/g, SITE_ORIGIN);

  // Convert root-relative attributes to relative paths so /Portfolio/ works directly
  out = out.replace(/(href|src|action|poster|data-src-webm|data-src-mp4)=(["'])(\/[^"']*)\2/g, (_, attr, quote, val) => {
    return `${attr}=${quote}${rewriteRoutePath(val)}${quote}`;
  });

  // Convert industries redirect targets if present
  out = out.replace(/url=\/work(#[^"';]*)/g, 'url=./work.html$1');
  out = out.replace(/window\.location\.replace\((["'])\/work(#[^"']*)\1\)/g, 'window.location.replace($1./work.html$2$1)');

  return out;
}

function normalizeSiteMeta(content) {
  return content
    .replace(/http:\/\/localhost:3000\/(about|work|how-we-work|contact|industries)/g, `${SITE_ORIGIN}/$1.html`)
    .replace(/http:\/\/localhost:3000\//g, `${SITE_ORIGIN}/`)
    .replace(/http:\/\/localhost:3000/g, SITE_ORIGIN);
}

function build() {
  console.log('Building static portfolio for GitHub Pages...');
  console.log(`Target origin: ${SITE_ORIGIN}`);

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Ensure GitHub Pages does not run Jekyll and strip _next/
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');

  // Copy and normalize HTML pages
  for (const file of HTML_FILES) {
    const src = path.join(ROOT_DIR, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required HTML file: ${file}`);
    }
    const content = fs.readFileSync(src, 'utf8');
    fs.writeFileSync(path.join(DIST_DIR, file), normalizeHtmlForStaticHosting(content), 'utf8');
  }

  // Copy root assets & normalize robots.txt / sitemap.xml
  for (const file of ROOT_ASSETS) {
    const src = path.join(ROOT_DIR, file);
    if (!fs.existsSync(src)) continue;
    const dest = path.join(DIST_DIR, file);
    if (file === 'robots.txt' || file === 'sitemap.xml') {
      const content = fs.readFileSync(src, 'utf8');
      fs.writeFileSync(dest, normalizeSiteMeta(content), 'utf8');
    } else {
      fs.copyFileSync(src, dest);
    }
  }

  // Copy static directories
  copyRecursive(path.join(ROOT_DIR, 'glass'), path.join(DIST_DIR, 'glass'));
  copyRecursive(path.join(ROOT_DIR, 'images'), path.join(DIST_DIR, 'images'));
  copyRecursive(path.join(ROOT_DIR, '_next', 'static', 'media'), path.join(DIST_DIR, '_next', 'static', 'media'));
  copyRecursive(
    path.join(ROOT_DIR, '_next', 'static', 'chunks'),
    path.join(DIST_DIR, '_next', 'static', 'chunks'),
    (filePath) => filePath.endsWith('.css')
  );

  // Create clean 404.html for GitHub Pages fallback
  const notFoundHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Page Not Found | Hariprasath B K</title>
  <meta http-equiv="refresh" content="2;url=./index.html" />
  <style>
    body { background: #000; color: #f5f5f7; font-family: system-ui, -apple-system, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; text-align: center; padding: 24px; }
    a { color: #818cf8; text-decoration: none; font-weight: 600; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div>
    <h1 style="margin:0 0 8px;font-size:2rem;">Redirecting to Portfolio...</h1>
    <p style="color:#a1a1aa;margin:0 0 18px;">If you are not redirected automatically, click below.</p>
    <a href="./index.html">Go to Home &rarr;</a>
  </div>
</body>
</html>
`;
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundHtml, 'utf8');

  // Verify all local asset references inside HTML files exist in dist/
  const missing = [];
  const optionalWarnings = [];
  for (const file of HTML_FILES) {
    const html = fs.readFileSync(path.join(DIST_DIR, file), 'utf8');
    const refs = [...html.matchAll(/(href|src|poster|data-src-webm|data-src-mp4)=["'](\.[^"'#?]+)(?:[?#][^"']*)?["']/g)];
    const seen = new Set();
    for (const [, attr, relRef] of refs) {
      const key = `${attr}:${relRef}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const target = path.join(DIST_DIR, relRef);
      if (!fs.existsSync(target)) {
        if (attr === 'data-src-mp4' && fs.existsSync(target.replace(/\.mp4$/i, '.webm'))) {
          optionalWarnings.push(`${file} -> ${relRef} (optional MP4 fallback absent; .webm present)`);
        } else {
          missing.push(`${file} -> ${relRef}`);
        }
      }
    }
  }

  if (optionalWarnings.length > 0) {
    console.warn(`Optional fallback notice:\n  ${optionalWarnings.join('\n  ')}`);
  }

  if (missing.length > 0) {
    throw new Error(`Missing built assets:\n${missing.join('\n')}`);
  }

  let fileCount = 0;
  let totalBytes = 0;
  function countStats(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) countStats(p);
      else {
        fileCount++;
        totalBytes += fs.statSync(p).size;
      }
    }
  }
  countStats(DIST_DIR);

  console.log(`Build complete: ${fileCount} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB) written to ./dist`);
}

build();
