import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function unifiedApiDevPlugin(): Plugin {
  return {
    name: 'unified-watchlist-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        if (!url.startsWith('/api/')) return next();

        try {
          if (url.startsWith('/api/auth')) {
            const mod = await server.ssrLoadModule('/api/auth.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/portfolio')) {
            const mod = await server.ssrLoadModule('/api/portfolio.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/circle')) {
            const mod = await server.ssrLoadModule('/api/circle.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/google')) {
            const mod = await server.ssrLoadModule('/api/google.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/tencent')) {
            const mod = await server.ssrLoadModule('/api/tencent.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/sentiment')) {
            const mod = await server.ssrLoadModule('/api/sentiment.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/fed')) {
            const mod = await server.ssrLoadModule('/api/fed.ts');
            await mod.default(req, res);
            return;
          }
          if (url.startsWith('/api/turnover')) {
            const mod = await server.ssrLoadModule('/api/turnover.ts');
            await mod.default(req, res);
            return;
          }
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) {
      process.env[k] = v;
    }
  }

  return {
    plugins: [react(), tailwindcss(), unifiedApiDevPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@circle': path.resolve(__dirname, 'src/modules/circle'),
        '@google': path.resolve(__dirname, 'src/modules/google'),
        '@tencent': path.resolve(__dirname, 'src/modules/tencent'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5180,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'react-vendor';
            }
            if (id.includes('/echarts/') || id.includes('/zrender/')) {
              return 'echarts-vendor';
            }
            if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/victory-vendor/')) {
              return 'recharts-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
