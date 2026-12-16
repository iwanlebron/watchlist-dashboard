import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Activity, Lock } from 'lucide-react';
import { clearSensitiveSwrCache } from '../lib/swrCache';

interface AuthContextValue {
  lockNow: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  lockNow: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'locked' | 'authenticated'>('checking');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { credentials: 'same-origin', cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { authenticated?: boolean };
        setStatus(data.authenticated ? 'authenticated' : 'locked');
        return;
      }
      setStatus('locked');
    } catch {
      setStatus('locked');
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { authenticated?: boolean; error?: string };
      if (res.ok && data.authenticated) {
        setPassword('');
        setStatus('authenticated');
      } else {
        setError(data.error || '密码不正确，请重试');
        setPassword('');
      }
    } catch {
      setError('网络请求失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const lockNow = useCallback(async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch {
      // ignore network error and still lock locally
    }
    clearSensitiveSwrCache();
    setPassword('');
    setError(null);
    setStatus('locked');
  }, []);

  if (status === 'checking') {
    return (
      <main className="min-h-dvh bg-[var(--surface-bg)] text-[var(--text-primary)] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-xs text-[var(--text-muted)]" role="status">
          <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" aria-hidden="true" />
          <span>正在验证会话…</span>
        </div>
      </main>
    );
  }

  if (status === 'locked') {
    return (
      <main className="min-h-dvh bg-[var(--surface-bg)] text-[var(--text-primary)] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm unified-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <span className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] border border-[var(--border-subtle)] flex items-center justify-center" aria-hidden="true">
              <Activity className="w-5 h-5 text-[var(--accent)]" />
            </span>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                自选投研终端
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                请输入访问密码解锁持仓与看板
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="visually-hidden">
                访问密码
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-password"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'auth-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="输入 6 位访问密码"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-base sm:text-sm tracking-widest bg-[var(--surface-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-faint)] placeholder:tracking-normal border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none transition"
                />
              </div>
              {error && (
                <p id="auth-error" role="alert" className="text-xs text-rose-500 px-1 font-medium">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !password.trim()}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] text-white hover:opacity-95 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? '验证中…' : '解锁进入'}
            </button>
          </form>

          <p className="text-[11px] text-center text-[var(--text-faint)]">
            验证通过后将在本设备记住登录态 30 天，随时可点顶栏锁屏
          </p>
        </div>
      </main>
    );
  }

  return <AuthContext.Provider value={{ lockNow }}>{children}</AuthContext.Provider>;
}
