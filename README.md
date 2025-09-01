# React to WordPress Theme Converter

A Node.js Express service that converts React projects into WordPress block themes that are fully editable in Gutenberg.

## Features

- Converts React projects (Vite, Create React App, Next.js) to WordPress block themes
- Supports both built HTML files and Server-Side Rendering (SSR)
- Auto-discovers pages from `src/pages/*.(jsx|tsx)`
- Converts HTML elements to Gutenberg blocks
- Copies and rewrites asset URLs
- Generates complete WordPress theme structure

## Requirements

- Node.js ≥ 18
- Windows, macOS, or Linux

## Installation

```bash
npm install
```

## Usage

### Start the server

```bash
npm run dev
```

The server will start on `http://localhost:3000`

### Health check

```bash
curl http://localhost:3000/health
```

### Convert a React project

```bash
curl -X POST -F "zip=@path/to/your/react-project.zip" http://localhost:3000/convert --output theme.zip
```

### Windows PowerShell example

```powershell
curl -X POST -F "zip=@D:\Temp\react-app.zip" http://localhost:3000/convert --output D:\Temp\theme.zip
```

## WordPress Installation

1. Go to WordPress Admin → Appearance → Themes
2. Click "Add New" → "Upload Theme"
3. Upload the generated `theme.zip` file
4. Activate the theme

## How it works

1. **Upload**: POST a ZIP file containing your React project (without node_modules)
2. **Extract**: Unzip to a temporary directory
3. **Detect**: Identify project type (Vite, CRA, Next.js)
4. **Build HTML**: Use existing build files or perform SSR
5. **Convert**: Transform HTML to Gutenberg blocks
6. **Copy Assets**: Move public assets and rewrite URLs
7. **Scaffold**: Generate WordPress theme files
8. **Zip**: Package everything into a WordPress theme
9. **Download**: Return the theme ZIP file

## Generated Theme Structure

```
theme-name/
├── style.css          # Theme header and styles
├── theme.json         # Block theme configuration
├── functions.php      # WordPress functions
├── parts/
│   ├── header.html    # Site header template part
│   └── footer.html    # Site footer template part
├── templates/
│   ├── front-page.html # Homepage template
│   ├── page.html      # Page template
│   ├── single.html    # Post template
│   └── *.html         # Additional page templates
└── assets/            # Copied from public/ directory
```

## Server Files

The converted theme is also saved server-side in `./exports/<theme>-<jobId>.zip` for backup purposes.

## Supported React Project Types

- **Vite**: Detects `vite.config.*` files
- **Create React App**: Detects `react-scripts` in package.json
- **Next.js**: Detects `next.config.*` files
- **Generic**: Any React project with `src/App.jsx` or `public/index.html`

## Block Conversions

- `h1-h6` → `wp:heading`
- `p` → `wp:paragraph`
- `img` → `wp:image`
- `a/button` → `wp:buttons` with `wp:button`
- `ul/ol` → `wp:list`
- Container elements → `wp:group`

## Error Handling

- Graceful fallbacks for missing files
- Detailed error logging
- Automatic cleanup of temporary files
- Proper HTTP status codes and error messages
