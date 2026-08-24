import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { getUserDisplayName } from '../lib/greetings';

export default function UserProfile() {
  const { user, updateUsername } = useAuth();
  const displayName = getUserDisplayName(user);

  const [isOpen, setIsOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleOpen = () => {
    setNameInput(displayName === 'Friend' ? '' : displayName);
    setError(null);
    setIsOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setError('Please enter a username or name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateUsername(nameInput.trim());
      setIsOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to update username.');
    } finally {
      setSaving(false);
    }
  };

  const initial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="group flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-xs sm:text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-all shadow-2xs"
        title="Click to edit username"
      >
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white shadow-inner group-hover:bg-brand-700 transition-colors">
          {initial}
        </span>
        <span className="max-w-[120px] sm:max-w-[160px] truncate">{displayName}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          fill="currentColor"
          className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400 group-hover:text-slate-600 transition-colors"
        >
          <path d="M13.488 2.513a1.75 1.75 0 0 0-2.475 0L6.75 6.774l-.865 2.596a.75.75 0 0 0 .945.945l2.596-.865 4.261-4.262a1.75 1.75 0 0 0 0-2.475Z" />
          <path d="M4.75 3.5a.75.75 0 0 0-.75.75v7.5c0 .414.336.75.75.75h7.5a.75.75 0 0 0 .75-.75V8.5a.75.75 0 0 0-1.5 0v2.5h-6v-6h2.5a.75.75 0 0 0 0-1.5H4.75Z" />
        </svg>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Edit your username</h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Personalize how you appear and are greeted on your dashboard.
            </p>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Display Name / Username</span>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={30}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Kwame, Joe, Nana"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-brand-700 focus:outline-none focus:ring-1 focus:ring-brand-700"
                />
              </label>

              {error && (
                <p className="text-xs text-red-600 bg-red-50 p-2 rounded-md">{error}</p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    // trigger tour if on dashboard
                    const tourBtn = document.querySelector('button[title*="walkthrough"]');
                    if (tourBtn) tourBtn.click();
                  }}
                  className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
                >
                  <span>🧭</span> Replay onboarding tour
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-md bg-brand-700 px-4 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
                  >
                    {saving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
