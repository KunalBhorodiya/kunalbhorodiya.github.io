import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://kunalbhorodiya.github.io',
  base: '/',

  devToolbar: {
    enabled: false
  },

  integrations: [
    sitemap({ filter: (url) => !new URL(url).pathname.endsWith('/admin/') })
  ],

  vite: {
    plugins: [tailwind()]
  },
});