import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  site: process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
  base: process.env.BASE_PATH || '/',
  devToolbar: { enabled: false },
  integrations: [sitemap()],
  vite: { plugins: [tailwind()] },
});
