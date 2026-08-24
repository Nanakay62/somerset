import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { inputCls } from '../lib/ui';

export default function Login() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null); setNotice(null); setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate('/');
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: username.trim() || undefined,
              full_name: username.trim() || undefined,
            },
          },
        });
        if (error) throw error;
        setNotice('Account created. Check your inbox for a confirmation email, then sign in.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendMagicLink() {
    if (!email.trim()) { setError('Enter your email address first.'); return; }
    setError(null); setNotice(null); setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
        data: username.trim() ? { username: username.trim(), full_name: username.trim() } : undefined,
      },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setNotice(`Magic link sent to ${email}. Check your inbox.`);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-700 font-bold text-white">S</div>
          <div className="text-lg font-semibold text-slate-900">
            Somerset <span className="font-normal text-slate-500">Affiliate Analytics</span>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <h1 className="font-semibold text-slate-900">
            {mode === 'signin' ? 'Sign in' : 'Create your account'}
          </h1>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'signup' && (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Username / Name</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Kwame, Joe"
                  className={inputCls}
                />
              </label>
            )}
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <input
                type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" className={inputCls}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input
                type="password" required minLength={6} value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" className={inputCls}
              />
            </label>
            <button
              type="submit" disabled={busy}
              className="w-full rounded-md bg-brand-700 px-4 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
            >
              {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <button
            type="button" onClick={sendMagicLink} disabled={busy}
            className="mt-3 w-full rounded-md border border-slate-300 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            Email me a magic link instead
          </button>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {notice && <p className="mt-3 text-sm text-brand-800">{notice}</p>}

          <p className="mt-5 text-center text-sm text-slate-500">
            {mode === 'signin' ? 'No account yet?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null); setNotice(null);
              }}
              className="font-medium text-brand-700 hover:underline"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}