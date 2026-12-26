import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import { SSRShieldCrest } from './SSRLogo';
import { useAuth } from '../lib/auth';

export function LoginScreen() {
  const { signIn, authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError ?? authError;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLocalError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    setLocalError(null);
    const err = await signIn(email, password);
    if (err) {
      setLocalError(err);
    }
    setSubmitting(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="ssr-card rounded-2xl p-7 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <SSRShieldCrest className="h-14 w-14" />
            <h1 className="mt-4 font-[Oswald] text-2xl font-bold uppercase tracking-wider text-[#EDE4CE]">
              Project: Rebirth
            </h1>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-[#C5A059]">
              Authorized Personnel Only
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="ssr-login-email"
                className="block font-mono text-[11px] uppercase tracking-wider text-[#B3AA95]"
              >
                Email
              </label>
              <input
                id="ssr-login-email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@example.com"
                className="mt-1.5 w-full rounded-lg border border-[#2E382E] bg-[#0E110E] px-3.5 py-2.5 text-sm text-[#EDE4CE] placeholder-[#5A564B] outline-none transition focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8]/40"
              />
            </div>

            <div>
              <label
                htmlFor="ssr-login-password"
                className="block font-mono text-[11px] uppercase tracking-wider text-[#B3AA95]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="ssr-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-[#2E382E] bg-[#0E110E] py-2.5 pl-3.5 pr-10 text-sm text-[#EDE4CE] placeholder-[#5A564B] outline-none transition focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#7A7566] transition hover:text-[#EDE4CE] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#C83232]/50 bg-[#471515]/50 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[#38BDF8]/50 bg-[#0E3A4D] px-4 py-2.5 font-[Oswald] text-sm font-semibold uppercase tracking-widest text-[#67E8F9] transition hover:bg-[#134B63] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <Lock className="-ml-1 h-4 w-4" />
              {submitting ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-wider text-[#7A7566]">
            Single-User Access · Public Registration Disabled
          </p>
        </div>
      </div>
    </div>
  );
}
