import express from 'express';
import multer from 'multer';
import path from 'path';
import os from 'os';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';
import AdmZip from 'adm-zip';

import { detectProject } from './src/detectors.js';
import { buildCanonicalHTML } from './src/buildCanonicalHTML.js';
import { mapHtmlToBlocks } from './src/mapHtmlToBlocks.js';
import { scaffoldTheme } from './src/scaffoldTheme.js';
import { copyPublicAssetsAndRewrite } from './src/assets.js';
import { zipDir } from './src/zip.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

// Ensure exports directory exists
const exportsDir = path.join(__dirname, 'exports');
await fs.mkdir(exportsDir, { recursive: true });

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 200 * 1024 * 1024, // 200MB
  },
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// Main conversion endpoint
app.post('/convert', upload.single('zip'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No ZIP file provided' });
    }

    const jobId = nanoid();
    
    // Create temp directories
    const absTmpRoot = path.join(os.tmpdir(), `rtw-${jobId}`);
    const projectDir = path.join(absTmpRoot, 'project');
    const outDir = path.join(absTmpRoot, 'out');

    await fs.mkdir(projectDir, { recursive: true });
    await fs.mkdir(outDir, { recursive: true });

    // unzip uploaded zip into projectDir
    const z = new AdmZip(req.file.buffer);
    z.extractAllTo(projectDir, true);

    // detect (optional info)
    const meta = await detectProject(projectDir);
    console.log('Project info:', meta);

    // get HTML pages via build/dist OR SSR
    const pages = await buildCanonicalHTML({ projectDir }); // [{route:'/', html}, ...]
    if (!Array.isArray(pages) || pages.length === 0) {
      throw new Error('No pages produced from build/SSR');
    }

    // Prepare theme paths
    const themeName = (req.body?.themeName || 'ConvertedTheme').trim();
    const themeSlug = themeName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
    const themeDir  = path.join(outDir, themeSlug);
    await fs.mkdir(themeDir, { recursive: true });

    // map each HTML to Gutenberg block markup and rewrite assets
    const templates = [];
    for (const p of pages) {
      let blockMarkup = await mapHtmlToBlocks(p.html);
      // Copy /public assets and rewrite <img src>
      const { copyPublicAssetsAndRewrite } = await import('./src/assets.js');
      blockMarkup = await copyPublicAssetsAndRewrite({ projectDir, themeDir, blockMarkup });

      const name = p.route === '/' ? 'front-page'
        : p.route.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'page';
      templates.push({ name, blockMarkup });
    }

    // scaffold the WP theme (guarantees header/footer/front-page/page/single)
    await scaffoldTheme({ themeDir, themeName, themeSlug, templates });

    // Build Tailwind CSS from the mapped HTML snippets
    const htmlSnippets = templates.map(t => t.blockMarkup);
    const { buildTailwind } = await import('./src/tailwindBuild.js');
    await buildTailwind({ projectDir, themeDir, htmlSnippets });

    // zip and return
    const resultZip = path.join(outDir, `${themeSlug}.zip`);
    await zipDir(themeDir, resultZip);

    // keep a server-side copy for debugging
    const exportDir = path.join(process.cwd(), 'exports');
    await fs.mkdir(exportDir, { recursive: true });
    const serverCopy = path.join(exportDir, `${themeSlug}-${jobId}.zip`);
    await fs.copyFile(resultZip, serverCopy);
    console.log('Saved server copy:', serverCopy);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(resultZip)}"`);
    const buf = await fs.readFile(resultZip);
    res.end(buf);
  } catch (e) {
    console.error('Conversion failed:', e);
    res.status(500).json({ error: e.message || 'Conversion failed' });
  }
});

app.listen(port, () => {
  console.log(`React to WordPress converter running on http://localhost:${port}`);
});
