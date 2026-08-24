import { useAuth } from '../auth/AuthContext';
import UserProfile from './UserProfile';

export default function Layout({ children }) {
  const { signOut } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md bg-brand-700 text-xs sm:text-sm font-bold text-white">
              S
            </div>
            <span className="text-sm sm:text-base font-semibold text-slate-900">
              Somerset <span className="hidden sm:inline font-normal text-slate-500">Affiliate Analytics</span>
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
            <UserProfile />
            <button
              onClick={signOut}
              className="rounded-md border border-slate-300 px-2.5 py-1.5 sm:px-3 sm:py-1.5 font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}