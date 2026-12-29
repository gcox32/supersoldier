import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function createGeminiMiddleware(apiKey: string, defaultModel: string): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.url === '/health' && req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ configured: Boolean(apiKey), defaultModel }));
      return;
    }

    if (req.method !== 'POST') {
      next();
      return;
    }

    res.setHeader('Content-Type', 'application/json');

    if (!apiKey) {
      res.statusCode = 500;
      res.end(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not set in web/.env.local',
        })
      );
      return;
    }

    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      const model =
        typeof parsed.model === 'string' && /^[a-zA-Z0-9._-]+$/.test(parsed.model)
          ? parsed.model
          : defaultModel;

      const { model: _ignored, ...geminiPayload } = parsed;

      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(geminiPayload),
        }
      );

      const text = await upstream.text();
      res.statusCode = upstream.status;
      res.end(text);
    } catch (err) {
      res.statusCode = 500;
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  };
}

function geminiProxyPlugin(apiKey: string, defaultModel: string): Plugin {
  const middleware = createGeminiMiddleware(apiKey, defaultModel);
  return {
    name: 'ssr-gemini-proxy',
    configureServer(server) {
      server.middlewares.use('/api/gemini', middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/gemini', middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const geminiApiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
  const defaultModel = env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-3.8-flash';

  return {
    plugins: [react(), tailwindcss(), geminiProxyPlugin(geminiApiKey, defaultModel)],
    server: {
      port: 5173,
    },
  };
});
