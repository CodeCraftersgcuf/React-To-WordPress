// src/scaffoldTheme.js
import path from 'path';
import fs from 'fs/promises';

export async function scaffoldTheme({ themeDir, themeName, themeSlug, templates }) {
  await fs.mkdir(themeDir, { recursive: true });
  await fs.mkdir(path.join(themeDir, 'templates'), { recursive: true });
  await fs.mkdir(path.join(themeDir, 'parts'), { recursive: true });

  // Core theme files
  await fs.writeFile(path.join(themeDir, 'style.css'), styleCss(themeName, themeSlug));
  await fs.writeFile(path.join(themeDir, 'theme.json'), themeJson());
  await fs.writeFile(path.join(themeDir, 'functions.php'), functionsPhp(themeSlug));

  // Root index.php (safety/no directory listing; also appeases some WP checks)
  await fs.writeFile(path.join(themeDir, 'index.php'), "<?php // Silence is golden.\n");

  // Template parts
  const headerPath = path.join(themeDir, 'parts', 'header.html');
  const footerPath = path.join(themeDir, 'parts', 'footer.html');
  await fs.writeFile(headerPath, headerPart());
  await fs.writeFile(footerPath, footerPart());

  // Choose front-page content
  const front = Array.isArray(templates) && templates.find(t => t.name === 'front-page') || (templates?.[0] ?? null);
  const frontMarkup = front?.blockMarkup || '<!-- wp:paragraph --><p>Empty</p><!-- /wp:paragraph -->';

  // Required templates
  const T = p => path.join(themeDir, 'templates', p);
  const frontPath  = T('front-page.html');
  const pagePath   = T('page.html');
  const singlePath = T('single.html');
  const indexPath  = T('index.html'); // REQUIRED for block themes
  const homePath   = T('home.html');  // nice-to-have for posts page

  await fs.writeFile(
    frontPath,
    `<!-- wp:template-part {"slug":"header"} /-->\n${frontMarkup}\n<!-- wp:template-part {"slug":"footer"} /-->`
  );

  await fs.writeFile(
    pagePath,
    `<!-- wp:template-part {"slug":"header"} /-->\n<!-- wp:post-content {"layout":{"type":"constrained"}} /-->\n<!-- wp:template-part {"slug":"footer"} /-->`
  );

  await fs.writeFile(
    singlePath,
    `<!-- wp:template-part {"slug":"header"} /-->\n<!-- wp:post-title {"level":1} /-->\n<!-- wp:post-content {"layout":{"type":"constrained"}} /-->\n<!-- wp:template-part {"slug":"footer"} /-->`
  );

  // New: index.html fallback (required)
  await fs.writeFile(
    indexPath,
    `<!-- wp:template-part {"slug":"header"} /-->\n<!-- wp:group {"layout":{"type":"constrained"}} -->\n<div class="wp-block-group">\n<!-- wp:post-content /-->\n</div>\n<!-- /wp:group -->\n<!-- wp:template-part {"slug":"footer"} /-->`
  );

  // New: home.html (posts index fallback)
  await fs.writeFile(
    homePath,
    `<!-- wp:template-part {"slug":"header"} /-->\n<!-- wp:group {"layout":{"type":"constrained"}} -->\n<div class="wp-block-group">\n<!-- wp:query {"queryId":1,"query":{"perPage":10,"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date"}} -->\n<div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title {"isLink":true} /-->\n<!-- wp:post-excerpt /-->\n<!-- /wp:post-template --></div>\n<!-- /wp:query -->\n</div>\n<!-- /wp:group -->\n<!-- wp:template-part {"slug":"footer"} /-->`
  );

  console.log('Theme scaffolded:', {
    themeDir,
    files: [headerPath, footerPath, frontPath, pagePath, singlePath, indexPath, homePath]
  });
}

function styleCss(name, slug){return `/*
Theme Name: ${name}
Description: Auto-converted block theme from React.
Version: 1.0.0
Text Domain: ${slug}
*/`; }

function themeJson(){return JSON.stringify({
  version: 3,
  settings: {
    appearanceTools: true,
    layout: { contentSize: "780px", wideSize: "1200px" },
    color: {
      palette: [
        { name: "Primary", slug: "primary", color: "#0ea5e9" },
        { name: "Dark", slug: "dark", color: "#0b1220" }
      ]
    },
    typography: {
      fontFamilies: [
        { name: "Inter", slug: "inter", fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif" }
      ]
    }
  },
  styles: { typography: { fontFamily: "var(--wp--preset--font-family--inter)" } }
}, null, 2);}

function functionsPhp(slug){return `<?php
function ${slug}_enqueue() {
  wp_enqueue_style('${slug}-style', get_stylesheet_uri(), [], wp_get_theme()->get('Version'));
  $tw = get_template_directory() . '/assets/tailwind.css';
  if ( file_exists( $tw ) ) {
    wp_enqueue_style('${slug}-tailwind', get_template_directory_uri() . '/assets/tailwind.css', [], wp_get_theme()->get('Version'));
  }
}
add_action('wp_enqueue_scripts', '${slug}_enqueue');

add_action('init', function () {
  register_block_pattern_category('${slug}-sections', ['label' => __('Sections', '${slug}')]);
});`; }

function headerPart(){return `<!-- wp:group {"tagName":"header","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"nowrap"}} -->
<header class="wp-block-group">
  <!-- wp:site-title /-->
  <!-- wp:navigation {"layout":{"type":"flex","justifyContent":"right"}} /-->
</header>
<!-- /wp:group -->`; }

function footerPart(){return `<!-- wp:group {"tagName":"footer","layout":{"type":"constrained"}} -->
<footer class="wp-block-group">
  <!-- wp:paragraph {"fontSize":"small"} -->
  <p class="has-small-font-size">© <?php echo esc_html( date('Y') ); ?></p>
  <!-- /wp:paragraph -->
</footer>
<!-- /wp:group -->`; }
