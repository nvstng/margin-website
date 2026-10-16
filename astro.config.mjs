import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import textEdit from './dev/text-edit/integration.mjs';

export default defineConfig({
  site: 'https://marginapp.in',
  integrations: [tailwind(), textEdit()],
  server: {
    port: 3201,
  },
});
