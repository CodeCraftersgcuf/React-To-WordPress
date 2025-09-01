import fs from 'fs/promises';
import path from 'path';

export async function detectProject(projectDir) {
  const result = {
    isVite: false,
    isCRA: false,
    isNext: false,
    hasBuild: false,
    hasPublicIndex: false
  };

  try {
    // Check for Vite
    const viteConfigs = ['vite.config.js', 'vite.config.ts', 'vite.config.mjs'];
    for (const config of viteConfigs) {
      try {
        await fs.access(path.join(projectDir, config));
        result.isVite = true;
        break;
      } catch (e) {
        // File doesn't exist
      }
    }

    // Check for Next.js
    const nextConfigs = ['next.config.js', 'next.config.ts', 'next.config.mjs'];
    for (const config of nextConfigs) {
      try {
        await fs.access(path.join(projectDir, config));
        result.isNext = true;
        break;
      } catch (e) {
        // File doesn't exist
      }
    }

    // Check for Create React App (package.json with react-scripts)
    try {
      const packageJsonContent = await fs.readFile(path.join(projectDir, 'package.json'), 'utf8');
      const packageJson = JSON.parse(packageJsonContent);
      if (packageJson.dependencies?.['react-scripts'] || packageJson.devDependencies?.['react-scripts']) {
        result.isCRA = true;
      }
    } catch (e) {
      // package.json doesn't exist or is invalid
    }

    // Check for build artifacts
    const buildPaths = ['dist/index.html', 'build/index.html'];
    for (const buildPath of buildPaths) {
      try {
        await fs.access(path.join(projectDir, buildPath));
        result.hasBuild = true;
        break;
      } catch (e) {
        // File doesn't exist
      }
    }

    // Check for public/index.html
    try {
      await fs.access(path.join(projectDir, 'public/index.html'));
      result.hasPublicIndex = true;
    } catch (e) {
      // File doesn't exist
    }

  } catch (error) {
    console.warn('Error detecting project:', error);
  }

  return result;
}
