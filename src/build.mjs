import { build } from 'esbuild';
await import('./page.mjs');
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'site/app.js', logLevel: 'warning' });
console.log('Built site/');
