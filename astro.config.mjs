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
    sitemap()
  ],

  vite: {
    plugins: [tailwind()]
  },
});