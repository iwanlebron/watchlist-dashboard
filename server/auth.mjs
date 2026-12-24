import crypto from 'node:crypto';

export const COOKIE_NAME = 'wl_session';
export const MAX_AGE_SEC = 30 * 24 * 3600; // 30 days

function sha256Buf(str) {
  return crypto.createHash('sha256').update(String(str), 'utf8').digest();
}

function getAccessPassword() {
  return (process.env.APP_ACCESS_PASSWORD || '').trim();
}

export function isAuthConfigured() {
  return getAccessPassword().length > 0;
}

function getSigningSecret() {
  const password = getAccessPassword();
  if (!password) return '';
  return (process.env.APP_AUTH_SECRET || '').trim() || password;
}

export async function readJsonBody(req) {
  if (req && req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null) {
      return req.body;
    }
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
  }
  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function verifyPassword(input) {
  const expected = getAccessPassword();
  if (!expected) return false;
  const candidate = typeof input === 'string' ? input.trim() : '';
  if (!candidate) return false;
  return crypto.timingSafeEqual(sha256Buf(candidate), sha256Buf(expected));
}

export function createSessionToken() {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error('Portfolio auth password is not configured');
  }
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const payload = `v1.${exp}`;
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function verifyAuth(req) {
  const secret = getSigningSecret();
  if (!secret) return false;

  const cookies = parseCookies(req?.headers?.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token || typeof token !== 'string') return false;

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(sha256Buf(parts[2]), sha256Buf(expectedSig));
  } catch {
    return false;
  }
}

export function setAuthCookie(res, token) {
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SEC}${isProd ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', cookie);
}

export function clearAuthCookie(res) {
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isProd ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', cookie);
}

export function requireAuth(req, res) {
  if (verifyAuth(req)) return true;
  res.statusCode = 401;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify({ error: 'Unauthorized' }));
  return false;
}
