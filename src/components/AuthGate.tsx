import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Lock, ShieldOff, Wallet } from 'lucide-react';
import { clearSensitiveSwrCache } from '../lib/swrCache';

type AuthStatus = 'checking' | 'locked' | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  configured: boolean;
  authenticated: boolean;
  checkSession: () => Promise<void>;
  lockNow: () => Promise<void>;
  markLocked: () => void;
  unlock: (password: string) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue>({
  status: 'locked',
  configured: false,
  authenticated: false,
  checkSession: async () => {},
  lockNow: async () => {},
  markLocked: () => {},
  unlock: async () => ({ ok: false, error: 'AuthProvider 未初始化' }),
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [configured, setConfigured] = useState<boolean>(false);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { credentials: 'same-origin', cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { authenticated?: boolean; configured?: boolean };
        const isConfigured = Boolean(data.configured);
        setConfigured(isConfigured);
        if (isConfigured && data.authenticated) {
          setStatus('authenticated');
          return;
        }
        clearSensitiveSwrCache();
        setStatus('locked');
        return;
      }
      setConfigured(false);
      clearSensitiveSwrCache();
      setStatus('locked');
    } catch {
      setConfigured(false);
      clearSensitiveSwrCache();
      setStatus('locked');
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const unlock = useCallback(async (rawPassword: string) => {
    const trimmed = rawPassword.trim();
    if (!trimmed) return { ok: false, error: '请输入访问密码' };
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        configured?: boolean;
        error?: string;
      };
      if (typeof data.configured === 'boolean') {
        setConfigured(data.configured);
      }
      if (res.ok && data.authenticated) {
        setStatus('authenticated');
        return { ok: true };
      }
      return { ok: false, error: data.error || '密码不正确，请重试' };
    } catch {
      return { ok: false, error: '网络请求失败，请稍后重试' };
    }
  }, []);

  const markLocked = useCallback(() => {
    clearSensitiveSwrCache();
    setStatus('locked');
  }, []);

  const lockNow = useCallback(async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch {
      // ignore network error and still lock locally
    }
    clearSensitiveSwrCache();
    setStatus('locked');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        configured,
        authenticated: status === 'authenticated',
        checkSession,
        lockNow,
        markLocked,
        unlock,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, configured, unlock } = useAuth();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!configured || !password.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await unlock(password);
      if (result.ok) {
        setPassword('');
      } else {
        setError(result.error || '密码不正确，请重试');
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'checking') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-20 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-xs text-[var(--text-muted)]" role="status">
          <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" aria-hidden="true" />
          <span>正在验证持仓访问权限…</span>
        </div>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-12 sm:py-20 flex items-center justify-center">
        <div className="w-full max-w-sm unified-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <span
              className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] border border-[var(--border-subtle)] flex items-center justify-center"
              aria-hidden="true"
            >
              {configured ? (
                <Wallet className="w-5 h-5 text-[var(--accent)]" />
              ) : (
                <ShieldOff className="w-5 h-5 text-[var(--text-muted)]" />
              )}
            </span>
            <div>
              <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                我的持仓 · 受保护模块
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                {configured
                  ? '请输入访问密码解锁个人持仓与仓位体检，其他投研模块可公开浏览。'
                  : '该模块未配置访问密码，已默认锁定（本地或未授权部署均不可访问）。'}
              </p>
            </div>
          </div>

          {configured ? (
            <>
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="portfolio-auth-password" className="visually-hidden">
                    访问密码
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[var(--text-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="portfolio-auth-password"
                      type="password"
                      inputMode="numeric"
                      autoComplete="current-password"
                      autoFocus
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'portfolio-auth-error' : undefined}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="输入访问密码"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl text-base sm:text-sm tracking-widest bg-[var(--surface-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-faint)] placeholder:tracking-normal border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none transition"
                    />
                  </div>
                  {error && (
                    <p
                      id="portfolio-auth-error"
                      role="alert"
                      className="text-xs text-rose-500 px-1 font-medium"
                    >
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || !password.trim()}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] text-white hover:opacity-95 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? '验证中…' : '解锁持仓模块'}
                </button>
              </form>

              <p className="text-[11px] text-center text-[var(--text-faint)]">
                验证通过后将在本设备记住 30 天，随时可点顶栏锁屏
              </p>
            </>
          ) : (
            <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3.5 py-3 text-[11px] text-[var(--text-muted)] text-center leading-relaxed">
              请在服务端环境变量中设置 <code className="font-mono text-[var(--text-primary)]">APP_ACCESS_PASSWORD</code> 后重启部署以启用此模块。
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
