import { readFileSync } from 'node:fs';
import { glob, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { replaceText } from './replace-text.mjs';

const SOURCE_GLOB = 'src/**/*.{astro,md,mdx,ts,js,mjs,json,yaml}';

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

const loadSources = async (root) => {
  const files = [];
  for await (const path of glob(SOURCE_GLOB, { cwd: root })) {
    files.push({ path, content: await readFile(new URL(path, root), 'utf8') });
  }
  return files;
};

export default function textEdit() {
  let root;
  return {
    name: 'text-edit',
    hooks: {
      'astro:config:setup': ({ command, config, injectScript }) => {
        if (command !== 'dev') return;
        root = config.root;
        injectScript('page', readFileSync(fileURLToPath(new URL('./client.js', import.meta.url)), 'utf8'));
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/__text-edit', async (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const { oldText, newText } = await readBody(req);
            const result = replaceText(await loadSources(root), oldText, newText);
            await writeFile(new URL(result.path, root), result.content);
            res.end(JSON.stringify({ path: result.path }));
          } catch (error) {
            res.statusCode = 409;
            res.end(JSON.stringify({ error: error.message }));
          }
        });
      },
    },
  };
}
