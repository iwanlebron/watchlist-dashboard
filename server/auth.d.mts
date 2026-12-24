import type { IncomingMessage, ServerResponse } from 'node:http';

export const COOKIE_NAME: string;
export const MAX_AGE_SEC: number;
export function isAuthConfigured(): boolean;
export function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>>;
export function verifyPassword(input: unknown): boolean;
export function createSessionToken(): string;
export function verifyAuth(req: IncomingMessage): boolean;
export function setAuthCookie(res: ServerResponse, token: string): void;
export function clearAuthCookie(res: ServerResponse): void;
export function requireAuth(req: IncomingMessage, res: ServerResponse): boolean;
