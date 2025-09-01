import fs from 'fs/promises';
import path from 'path';

export async function copyPublicAssetsAndRewrite({ projectDir, themeDir, blockMarkup }) {
  const publicDir = path.join(projectDir, 'public');
  const assetsDir = path.join(themeDir, 'assets');
  
  // Create assets directory if it doesn't exist
  await fs.mkdir(assetsDir, { recursive: true });
  
  // Copy public assets if they exist
  try {
    const publicExists = await fs.access(publicDir).then(() => true).catch(() => false);
    
    if (publicExists) {
      console.log('Copying public assets...');
      await copyDirectory(publicDir, assetsDir);
      console.log('Public assets copied successfully');
    }
  } catch (error) {
    console.warn('Error copying public assets:', error);
  }
  
  // Rewrite image URLs in block markup
  let updatedBlockMarkup = blockMarkup;
  
  // Replace src="/..." and src="./..." with WordPress template directory
  updatedBlockMarkup = updatedBlockMarkup.replace(
    /src=["'](\/|\.\/)([^"']+)["']/g,
    'src="<?php echo get_template_directory_uri(); ?>/assets/$2"'
  );
  
  // Also handle data-src attributes for lazy loading
  updatedBlockMarkup = updatedBlockMarkup.replace(
    /data-src=["'](\/|\.\/)([^"']+)["']/g,
    'data-src="<?php echo get_template_directory_uri(); ?>/assets/$2"'
  );
  
  return updatedBlockMarkup;
}

async function copyDirectory(src, dest) {
  try {
    const entries = await fs.readdir(src, { withFileTypes: true });
    
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      if (entry.isDirectory()) {
        await fs.mkdir(destPath, { recursive: true });
        await copyDirectory(srcPath, destPath);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  } catch (error) {
    console.warn(`Error copying directory ${src}:`, error);
  }
}
