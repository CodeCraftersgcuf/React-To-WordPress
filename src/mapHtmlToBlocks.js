// src/mapHtmlToBlocks.js
import * as cheerio from 'cheerio';

export async function mapHtmlToBlocks(html) {
  const $ = cheerio.load(html);
  const body = $('body').length ? $('body') : $.root();
  const out = [];

  body.children().each((_, el) => {
    walk($, $(el), out);
  });

  return `<!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group">
${out.join('\n')}
</div>
<!-- /wp:group -->`;
}

function walk($root, node, out) {
  if (!node || !node[0]) return;
  const tag = (node[0].tagName || '').toLowerCase();
  const cls = (node.attr('class') || '').trim();
  const clsAttr = cls ? ` "className":"${escAttr(cls)}",` : '';

  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag[1]) || 2;
    const text = esc(node.text().trim() || 'Heading');
    out.push(`<!-- wp:heading {${clsAttr}"level":${level}} -->
<${tag}${cls ? ` class="${escAttr(cls)}"` : ''}>${text}</${tag}>
<!-- /wp:heading -->`);
    return;
  }

  if (tag === 'p') {
    const text = esc(node.text().trim() || 'Paragraph');
    out.push(`<!-- wp:paragraph {${clsAttr.slice(1).replace(/,$/,'')}} -->
<p${cls ? ` class="${escAttr(cls)}"` : ''}>${text}</p>
<!-- /wp:paragraph -->`);
    return;
  }

  if (tag === 'img') {
    const src = node.attr('src') || '';
    const alt = esc(node.attr('alt') || '');
    out.push(`<!-- wp:image {${clsAttr.slice(1).replace(/,$/,'')}} -->
<figure class="wp-block-image${cls ? ' '+escAttr(cls) : ''}"><img src="${src}" alt="${alt}" /></figure>
<!-- /wp:image -->`);
    return;
  }

  if (tag === 'ul' || tag === 'ol') {
    const ordered = tag === 'ol';
    const items = node.find('li').toArray()
      .map(li => `<li>${esc($root(li).text().trim())}</li>`)
      .join('');
    out.push(`<!-- wp:list {${clsAttr.slice(1).replace(/,$/,'')}} -->
<${tag}${cls ? ` class="${escAttr(cls)}"` : ''}>${items}</${tag}>
<!-- /wp:list -->`);
    return;
  }

  if (tag === 'a' || tag === 'button') {
    const href = node.attr('href') || '#';
    const text = esc(node.text().trim() || 'Button');
    out.push(`<!-- wp:buttons {${clsAttr.slice(1).replace(/,$/,'')}} -->
<div class="wp-block-buttons${cls ? ' '+escAttr(cls) : ''}">
  <!-- wp:button -->
  <div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="${href}">${text}</a></div>
  <!-- /wp:button -->
</div>
<!-- /wp:buttons -->`);
    return;
  }

  if (['header','footer','section','div','main','article','nav'].includes(tag)) {
    const inner = [];
    node.contents().each((_, child) => walk($root, $root(child), inner));
    if (inner.length) {
      out.push(`<!-- wp:group {${clsAttr.slice(1).replace(/,$/,'')}} -->
<div class="wp-block-group${cls ? ' '+escAttr(cls) : ''}">
${inner.join('\n')}
</div>
<!-- /wp:group -->`);
    }
    return;
  }

  const txt = (node.text && node.text().trim()) || '';
  if (txt) {
    out.push(`<!-- wp:paragraph {${clsAttr.slice(1).replace(/,$/,'')}} --><p${cls ? ` class="${escAttr(cls)}"` : ''}>${esc(txt)}</p><!-- /wp:paragraph -->`);
  }
}

function esc(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function escAttr(s) {
  return s.replace(/"/g, '&quot;');
}
