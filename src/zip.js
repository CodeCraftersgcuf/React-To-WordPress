import fs from 'fs/promises';
import path from 'path';
import AdmZip from 'adm-zip';

export async function zipDir(dir, zipPath) {
  try {
    const zip = new AdmZip();
    
    async function addToZip(currentDir, relativePath = '') {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const zipPath = relativePath ? path.join(relativePath, entry.name) : entry.name;
        
        if (entry.isDirectory()) {
          // Recursively add directory contents
          await addToZip(fullPath, zipPath);
        } else {
          // Add file to zip
          const content = await fs.readFile(fullPath);
          zip.addFile(zipPath, content);
        }
      }
    }
    
    await addToZip(dir);
    
    // Write the ZIP file
    await fs.writeFile(zipPath, zip.toBuffer());
    
  } catch (error) {
    console.error('Error creating ZIP:', error);
    throw error;
  }
}
