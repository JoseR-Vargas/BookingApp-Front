import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { siteUrlFrom } from './src/seo/default-site-url.js';

// SPEC 45: index.html points its share card at an absolute URL, built from VITE_SITE_URL (or the default domain).
const siteUrlInHtml = () => ({
  name: 'site-url-in-html',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replaceAll('%SITE_URL%', siteUrlFrom(process.env.VITE_SITE_URL)),
  },
});

// Vitest config lives here too (Vitest reads the `test` block from the Vite config).
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), siteUrlInHtml()],
  // The renderer of the prerender (dist-ssr/) only needs its code: the public files go to dist/ once.
  build: { copyPublicDir: !isSsrBuild },
  test: {
    environment: 'jsdom',
    globals: true,
    // Only the React suites under src/ are collected.
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: './src/test/setup.js',
  },
}));
