import {defineConfig} from 'vite'
// Every browser that has WebGL2 reads woff2: the older copies of the fonts stay at home.
const slim = {name: 'slim', generateBundle(_, files) { for (const n of Object.keys(files)) if (n.endsWith('.woff')) delete files[n]; for (const f of Object.values(files)) if (f.fileName.endsWith('.css')) f.source = String(f.source).replace(/,\s*url\([^)]*\.woff\)\s*format\([^)]*\)/g, '') }}
export default defineConfig({base: './', plugins: [slim], build: {target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0, rollupOptions: {output: {entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]'}}}})
