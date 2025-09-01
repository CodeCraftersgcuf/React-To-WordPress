import * as cheerio from 'cheerio';

export async function mapHtmlToBlocks(html) {
  const $ = cheerio.load(html);
  
  // Remove script and style tags
  $('script, style').remove();
  
  // Find the main content area
  let content = $('body');
  if ($('#root').length) {
    content = $('#root');
  } else if ($('main').length) {
    content = $('main');
  }
  
  // Convert HTML to blocks
  const blocks = convertNodeToBlocks(content, $);
  
  // Wrap in a group block
  return `<!-- wp:group {"layout":{"type":"constrained"}} -->
<div class="wp-block-group">
${blocks}
</div>
<!-- /wp:group -->`;
}

function convertNodeToBlocks(node, $) {
  let blocks = '';
  
  node.children().each((i, child) => {
    const $child = $(child);
    const tagName = child.tagName?.toLowerCase();
    
    if (tagName === 'h1' || tagName === 'h2' || tagName === 'h3' || 
        tagName === 'h4' || tagName === 'h5' || tagName === 'h6') {
      blocks += convertHeadingToBlock($child, tagName);
    } else if (tagName === 'p') {
      blocks += convertParagraphToBlock($child);
    } else if (tagName === 'img') {
      blocks += convertImageToBlock($child);
    } else if (tagName === 'a' || tagName === 'button') {
      blocks += convertButtonToBlock($child, tagName);
    } else if (tagName === 'ul' || tagName === 'ol') {
      blocks += convertListToBlock($child, tagName, $);
    } else if (isContainerTag(tagName)) {
      blocks += convertContainerToBlock($child, $);
    } else if ($child.text().trim()) {
      // Fallback: if node has text content, wrap in paragraph
      blocks += convertTextToParagraph($child);
    }
  });
  
  return blocks;
}

function convertHeadingToBlock($heading, level) {
  const text = $heading.text().trim();
  if (!text) return '';
  
  return `<!-- wp:heading {"level":${level.charAt(1)}} -->
<${level} class="wp-block-heading">${text}</${level}>
<!-- /wp:heading -->`;
}

function convertParagraphToBlock($paragraph) {
  const text = $paragraph.text().trim();
  if (!text) return '';
  
  return `<!-- wp:paragraph -->
<p class="wp-block-paragraph">${text}</p>
<!-- /wp:paragraph -->`;
}

function convertImageToBlock($image) {
  const src = $image.attr('src') || $image.attr('data-src') || '';
  const alt = $image.attr('alt') || '';
  const title = $image.attr('title') || '';
  
  if (!src) return '';
  
  return `<!-- wp:image {"align":"center","sizeSlug":"large"} -->
<figure class="wp-block-image aligncenter size-large">
<img src="${src}" alt="${alt}" title="${title}"/>
</figure>
<!-- /wp:image -->`;
}

function convertButtonToBlock($button, tagName) {
  const text = $button.text().trim();
  const href = $button.attr('href') || '#';
  
  if (!text) return '';
  
  return `<!-- wp:buttons -->
<div class="wp-block-buttons">
<!-- wp:button -->
<div class="wp-block-button">
<${tagName === 'a' ? 'a' : 'a'} class="wp-block-button__link wp-element-button" href="${href}">${text}</${tagName === 'a' ? 'a' : 'a'}>
</div>
<!-- /wp:button -->
</div>
<!-- /wp:buttons -->`;
}

function convertListToBlock($list, tagName, $) {
  const items = [];
  $list.find('li').each((i, li) => {
    const text = $(li).text().trim();
    if (text) {
      items.push(`<li>${text}</li>`);
    }
  });
  
  if (items.length === 0) return '';
  
  return `<!-- wp:list -->
<${tagName} class="wp-block-list">
${items.join('\n')}
</${tagName}>
<!-- /wp:list -->`;
}

function convertContainerToBlock($container, $) {
  const children = convertNodeToBlocks($container, $);
  if (!children.trim()) return '';
  
  return `<!-- wp:group -->
<div class="wp-block-group">
${children}
</div>
<!-- /wp:group -->`;
}

function convertTextToParagraph($node) {
  const text = $node.text().trim();
  if (!text) return '';
  
  return `<!-- wp:paragraph -->
<p class="wp-block-paragraph">${text}</p>
<!-- /wp:paragraph -->`;
}

function isContainerTag(tagName) {
  return ['header', 'footer', 'section', 'div', 'main', 'article', 'nav'].includes(tagName);
}
