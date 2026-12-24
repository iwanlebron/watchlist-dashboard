import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearAuthCookie,
  createSessionToken,
  isAuthConfigured,
  readJsonBody,
  setAuthCookie,
  verifyAuth,
  verifyPassword,
} from '../server/auth.mjs';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase();
  const configured = isAuthConfigured();

  if (method === 'GET') {
    return sendJson(res, 200, {
      configured,
      authenticated: configured && verifyAuth(req),
    });
  }

  if (method === 'POST') {
    if (!configured) {
      return sendJson(res, 403, {
        configured: false,
        authenticated: false,
        error: '该模块未配置访问密码，已禁用访问',
      });
    }
    const body = await readJsonBody(req);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!verifyPassword(password)) {
      return sendJson(res, 401, { configured: true, authenticated: false, error: '密码错误' });
    }
    const token = createSessionToken();
    setAuthCookie(res, token);
    return sendJson(res, 200, { configured: true, authenticated: true });
  }

  if (method === 'DELETE') {
    clearAuthCookie(res);
    return sendJson(res, 200, { configured, authenticated: false });
  }

  return sendJson(res, 405, { error: 'Method Not Allowed' });
}
