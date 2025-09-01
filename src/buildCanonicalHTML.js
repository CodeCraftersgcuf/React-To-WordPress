import path from 'path';
import fs from 'fs/promises';
import { tmpdir } from 'os';
import crypto from 'crypto';
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';

async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }

// Resolve converter root (…/project root that has node_modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const converterRoot = path.resolve(__dirname, '..');

// Small helpers
const fwd = p => p.replace(/\\/g, '/');
const kebab = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g,'');

// Esbuild plugin: force bare imports to absolute files from converter's node_modules,
// and ignore CSS + asset imports during SSR bundling.
function ForcedAliasPlugin() {
  const req = createRequire(path.join(converterRoot, 'index.js'));
  const aliases = {};
  for (const mod of [
    'react',
    'react/jsx-runtime',
    'react-dom/server',
    'react-router-dom',
    'react-router-dom/server'
  ]) {
    try { aliases[mod] = req.resolve(mod); } catch {}
  }
  const cssFilter = /\.(css|scss|sass)$/i;
  const assetFilter = /\.(png|jpe?g|gif|svg|webp|ico|avif)$/i;

  return {
    name: 'forced-alias',
    setup(build) {
      build.onResolve({ filter: /^(react(\/jsx-runtime)?|react-dom\/server|react-router-dom(\/server)?)$/ }, args => {
        const mapped = aliases[args.path];
        if (mapped) return { path: mapped };
        return null;
      });
      build.onResolve({ filter: cssFilter }, args => ({
        path: path.isAbsolute(args.path) ? args.path : path.join(args.resolveDir, args.path),
        namespace: 'css-nop'
      }));
      build.onLoad({ filter: /.*/, namespace: 'css-nop' }, () => ({ contents: '', loader: 'text' }));
      build.onResolve({ filter: assetFilter }, args => ({
        path: path.isAbsolute(args.path) ? args.path : path.join(args.resolveDir, args.path),
        namespace: 'asset-nop'
      }));
      build.onLoad({ filter: /.*/, namespace: 'asset-nop' }, () => ({ contents: 'export default ""', loader: 'js' }));
    }
  };
}

export async function buildCanonicalHTML({ projectDir /*, meta */ }) {
  // Prefer a real SPA build if present
  for (const d of ['dist', 'build']) {
    const indexPath = path.join(projectDir, d, 'index.html');
    if (await exists(indexPath)) {
      const html = await fs.readFile(indexPath, 'utf8');
      console.log('Using built HTML at:', indexPath);
      return [{ route: '/', html }];
    }
  }

  // Locate App entry for SSR
  const srcDir = path.join(projectDir, 'src');
  const candidates = ['App.jsx','App.tsx','app.jsx','app.tsx'].map(f => path.join(srcDir, f));
  let appEntry = null;
  for (const c of candidates) if (await exists(c)) { appEntry = c; break; }

  // Fallbacks if App not found
  if (!appEntry) {
    const pub = path.join(projectDir, 'public', 'index.html');
    if (await exists(pub)) {
      const html = await fs.readFile(pub, 'utf8');
      console.log('Using public/index.html fallback:', pub);
      return [{ route: '/', html }];
    }
    console.warn('No App.* or public/index.html found — returning minimal HTML');
    return [{ route: '/', html: '<!doctype html><html><body><div id="root"><h1>Converted App</h1></div></body></html>' }];
  }

  const id = crypto.randomBytes(6).toString('hex');
  const tempDir = path.join(tmpdir(), `rtw-ssr-${id}`);
  await fs.mkdir(tempDir, { recursive: true });

  const appAbsImport = fwd(appEntry); // absolute path, forward slashes

  // Auto-discover routes from src/pages/*.(jsx|tsx)
  let extraRoutes = [];
  try {
    const pagesDir = path.join(projectDir, 'src', 'pages');
    const hasPages = await exists(pagesDir);
    if (hasPages) {
      const files = await fs.readdir(pagesDir);
      extraRoutes = files
        .filter(n => /\.(jsx|tsx)$/i.test(n))
        .map(n => '/' + kebab(n.replace(/\.(jsx|tsx)$/i, '')))
        .filter(r => r !== '/app' && r !== '/index'); // avoid weird names
    }
  } catch {}

  const entryCode = `
    import React from "react";
    import { renderToStaticMarkup } from "react-dom/server";
    import { StaticRouter } from "react-router-dom/server";
    import App from "${appAbsImport}";
    export function render(url="/") {
      const markup = renderToStaticMarkup(
        React.createElement(StaticRouter, { location: url }, React.createElement(App))
      );
      return "<!doctype html><html><head><meta charset=\\"utf-8\\"></head><body><div id=\\"root\\">" + markup + "</div></body></html>";
    }
  `;

  const entryFile = path.join(tempDir, 'ssr-entry.js');
  await fs.writeFile(entryFile, entryCode, 'utf8');
  const outfile = path.join(tempDir, 'ssr-bundle.cjs');

  console.log('converterRoot:', converterRoot);
  console.log('SSR appEntry:', appEntry);

  await build({
    entryPoints: [entryFile],
    outfile,
    platform: 'node',
    format: 'cjs',
    bundle: true,
    jsx: 'automatic',
    absWorkingDir: converterRoot,        // resolve from converter root that has node_modules
    mainFields: ['module','main'],
    resolveExtensions: ['.tsx','.ts','.jsx','.js','.json'],
    loader: { '.js': 'js', '.jsx': 'jsx', '.ts': 'ts', '.tsx': 'tsx' },
    plugins: [ForcedAliasPlugin()],
    target: 'node18'
  });

  const { render } = await import(pathToFileURL(outfile).href);

  const routes = ['/', '/about', '/contact', ...extraRoutes];
  const pages = [];
  for (const r of routes) {
    try {
      pages.push({ route: r, html: render(r) });
    } catch (e) {
      // non-fatal: one route failing shouldn't block others
      console.warn('SSR route failed:', r, e?.message);
    }
  }
  if (!pages.length) pages.push({ route: '/', html: render('/') });
  return pages;
}
