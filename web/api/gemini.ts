declare const process: {
  env: Record<string, string | undefined>;
};

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  [Symbol.asyncIterator](): AsyncIterator<Uint8Array | string>;
}

interface VercelResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  const decoder = new TextDecoder();
  let raw = '';
  for await (const chunk of req) {
    raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
  }
  raw += decoder.decode();
  const trimmed = raw.trim();
  return trimmed ? (JSON.parse(trimmed) as Record<string, unknown>) : {};
}

async function verifySupabaseAuth(req: VercelRequest): Promise<string | null> {
  const supabaseUrl =
    process.env.VITE_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL;
  const supabaseAnonKey =
    process.env.VITE_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return 'Missing Authorization token. Please sign in and retry.';
  }

  const userResp = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: authHeader,
    },
  });

  if (!userResp.ok) {
    return 'Invalid or expired session. Please sign in again.';
  }

  const allowedEmail = process.env.VITE_ALLOWED_EMAIL?.trim().toLowerCase();
  if (allowedEmail) {
    const userJson = (await userResp.json()) as { email?: string };
    if ((userJson.email ?? '').trim().toLowerCase() !== allowedEmail) {
      return 'Unauthorized account.';
    }
  }

  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');

  const apiKey = process.env.GEMINI_API_KEY || '';
  const defaultModel = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(JSON.stringify({ configured: Boolean(apiKey), defaultModel }));
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const authError = await verifySupabaseAuth(req);
  if (authError) {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: authError }));
    return;
  }

  if (!apiKey) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: 'GEMINI_API_KEY is not configured in Vercel Environment Variables.',
      })
    );
    return;
  }

  try {
    const parsed = await readJsonBody(req);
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
}
