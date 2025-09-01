// src/tailwindBuild.js
import path from 'path';
import fs from 'fs/promises';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import { pathToFileURL } from 'url';

export async function buildTailwind({ projectDir, themeDir, htmlSnippets }) {
  try {
    const assetsDir = path.join(themeDir, 'assets');
    await fs.mkdir(assetsDir, { recursive: true });

    // Prepare a temp "content" directory with html snippets so Tailwind can tree-shake utilities
    const contentDir = path.join(themeDir, '.tw-content');
    await fs.mkdir(contentDir, { recursive: true });
    const contentFiles = [];
    let idx = 0;
    for (const html of htmlSnippets || []) {
      const fp = path.join(contentDir, `page-${idx++}.html`);
      await fs.writeFile(fp, html, 'utf8');
      contentFiles.push(fp);
    }

    // try to load user's tailwind config from the uploaded project
    let userConfig = null;
    for (const name of ['tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.mjs']) {
      const p = path.join(projectDir, name);
      try {
        await fs.access(p);
        userConfig = (await import(pathToFileURL(p).href)).default || (await import(pathToFileURL(p).href));
        break;
      } catch {}
    }

    // minimal fallback config (no preflight to avoid nuking WP admin/editor styles)
    const fallbackConfig = {
      content: contentFiles,
      corePlugins: { preflight: false },
    };

    const config = userConfig ? { ...userConfig, content: [...(userConfig.content || []), ...contentFiles] } : fallbackConfig;

    const inputCss = '@tailwind components;\n@tailwind utilities;\n'; // no base → keep WP resets
    const result = await postcss([tailwind(config)]).process(inputCss, { from: undefined });
    const outCss = result.css || '';

    const outPath = path.join(assetsDir, 'tailwind.css');
    await fs.writeFile(outPath, outCss, 'utf8');

    // cleanup temp content files
    try { await fs.rm(contentDir, { recursive: true, force: true }); } catch {}
    return outPath;
  } catch (e) {
    console.warn('Tailwind build failed (continuing without it):', e?.message);
    return null;
  }
}
