import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { isSupabaseConfigured } from './lib/supabase';
import Dashboard from './pages/Dashboard';
import LinkDetail from './pages/LinkDetail';
import Login from './pages/Login';

function MissingEnvScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 sm:p-6 font-sans">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-lg">
            ⚠️
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Supabase Setup Required</h1>
            <p className="text-xs text-slate-500">Missing environment variables in Cloudflare</p>
          </div>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-700">
          <p>
            Your application needs your Supabase project keys to authenticate users and store link data.
          </p>

          <div className="rounded-lg bg-slate-900 p-3.5 text-xs font-mono text-slate-200 space-y-1.5 overflow-x-auto">
            <div><span className="text-emerald-400">VITE_SUPABASE_URL</span>=https://your-project.supabase.co</div>
            <div><span className="text-emerald-400">VITE_SUPABASE_ANON_KEY</span>=eyJhbGciOi...</div>
            <div><span className="text-sky-400">SUPABASE_URL</span>=https://your-project.supabase.co</div>
            <div><span className="text-sky-400">SUPABASE_SERVICE_ROLE_KEY</span>=eyJhbGciOi...</div>
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200/80 p-4 text-xs text-amber-950 space-y-2">
            <p className="font-semibold text-amber-900">How to add them in Cloudflare:</p>
            <ol className="list-decimal list-inside space-y-1.5 text-amber-800">
              <li>In Cloudflare Dashboard, open your <strong>Somerset</strong> project.</li>
              <li>Go to <strong>Settings</strong> → <strong>Variables and Secrets</strong> (or <strong>Build Variables</strong>).</li>
              <li>Add the 4 variables above with your Supabase values.</li>
              <li>Click <strong>Retry Deployment</strong> (or trigger a new build).</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" replace />} />
      <Route path="/links/:id" element={user ? <LinkDetail /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
    </Routes>
  );
}

export default function App() {
  if (!isSupabaseConfigured) {
    return <MissingEnvScreen />;
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
