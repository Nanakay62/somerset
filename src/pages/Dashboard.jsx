import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Layout from '../components/Layout';
import CreateLinkForm from '../components/CreateLinkForm';
import CopyButton from '../components/CopyButton';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { getUserDisplayName, getCreativeGreeting } from '../lib/greetings';
import { createDashboardTour } from '../lib/tour';

export default function Dashboard() {
  const { user, markTourSeen } = useAuth();
  const displayName = getUserDisplayName(user);
  const greeting = getCreativeGreeting(displayName);

  const [links, setLinks] = useState(null); // null = loading
  const [counts, setCounts] = useState({});
  const [linkToDelete, setLinkToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const tourStartedRef = useRef(false);

  const load = useCallback(async () => {
    const [{ data: linkRows, error }, { data: countRows }] = await Promise.all([
      supabase.from('links').select('*').order('created_at', { ascending: false }),
      supabase.rpc('link_click_counts'),
    ]);
    if (error) console.error(error);
    setLinks(linkRows ?? []);
    setCounts(Object.fromEntries((countRows ?? []).map((r) => [r.link_id, Number(r.clicks)])));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function confirmDelete() {
    if (!linkToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('links').delete().eq('id', linkToDelete.id);
      if (error) throw error;
      setLinks((prev) => (prev ? prev.filter((l) => l.id !== linkToDelete.id) : prev));
      setLinkToDelete(null);
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete link.');
    } finally {
      setDeleting(false);
    }
  }

  // First-time user onboarding tour trigger
  useEffect(() => {
    if (links === null || tourStartedRef.current) return;

    const hasSeenTour =
      user?.user_metadata?.has_seen_tour === true ||
      localStorage.getItem('has_seen_tour') === 'true';

    if (!hasSeenTour) {
      tourStartedRef.current = true;
      const timer = setTimeout(() => {
        const tour = createDashboardTour(() => {
          markTourSeen();
        });
        tour.drive();
      }, 400);

      return () => clearTimeout(timer);
    }
  }, [links, user, markTourSeen]);

  const handleStartTour = () => {
    const tour = createDashboardTour(() => {
      markTourSeen();
    });
    tour.drive();
  };

  const origin = window.location.origin;

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {greeting}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            One shareable link, geo-routed to the right store for every visitor.
          </p>
        </div>
        <button
          type="button"
          onClick={handleStartTour}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-brand-700 hover:text-brand-700 hover:bg-brand-50/50 active:bg-brand-50 transition-all shadow-2xs"
          title="Interactive walkthrough of Somerset"
        >
          <span className="text-brand-700">🧭</span>
          Quick tour
        </button>
      </div>

      <div className="mt-5 sm:mt-6">
        <CreateLinkForm onCreated={load} />
      </div>

      <div id="tour-links-list" className="mt-6 sm:mt-8 rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
        {links === null ? (
          <p className="p-4 sm:p-6 text-sm text-slate-500">Loading…</p>
        ) : links.length === 0 ? (
          <p className="p-4 sm:p-6 text-sm text-slate-500">No links yet — create your first one above.</p>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="block sm:hidden divide-y divide-slate-100">
              {links.map((l) => (
                <div key={l.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900 text-sm leading-snug break-words">
                      {l.product_name}
                    </h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <RouterLink
                        to={`/links/${l.id}`}
                        className="inline-flex items-center text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 px-2.5 py-1 rounded transition-colors"
                      >
                        Analytics →
                      </RouterLink>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setLinkToDelete(l);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        title="Delete link"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
                          <path fillRule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.074l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 1 1-1.498-.074l.275-5.5a.75.75 0 0 1 .786-.713Z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-md bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 min-w-0">
                    <code className="text-xs text-slate-600 truncate min-w-0 flex-1">
                      {origin}/l/{l.slug}
                    </code>
                    <CopyButton text={`${origin}/l/${l.slug}`} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand-700" />
                      {counts[l.id] ?? 0} {counts[l.id] === 1 ? 'click' : 'clicks'}
                    </span>
                    <span>{new Date(l.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 bg-slate-50/50">
                  <tr>
                    <th className="px-6 py-3 font-medium">Product</th>
                    <th className="px-6 py-3 font-medium">Link</th>
                    <th className="px-6 py-3 font-medium">Clicks</th>
                    <th className="px-6 py-3 font-medium">Created</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {links.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3 font-medium text-slate-900">{l.product_name}</td>
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <code className="text-xs text-slate-600">{origin}/l/{l.slug}</code>
                          <CopyButton text={`${origin}/l/${l.slug}`} />
                        </div>
                      </td>
                      <td className="px-6 py-3 text-slate-700 whitespace-nowrap">{counts[l.id] ?? 0}</td>
                      <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                        {new Date(l.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-3">
                          <RouterLink
                            to={`/links/${l.id}`}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            Analytics →
                          </RouterLink>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setLinkToDelete(l);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="Delete link"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
                              <path fillRule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.074l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 1 1-1.498-.074l.275-5.5a.75.75 0 0 1 .786-.713Z" clipRule="evenodd" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {linkToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                  <path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Delete smart link?</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Are you sure you want to delete <strong className="text-slate-900">{linkToDelete.product_name}</strong>? This will permanently remove its routing destinations and all click analytics.
            </p>

            {deleteError && (
              <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-600">{deleteError}</p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLinkToDelete(null)}
                disabled={deleting}
                className="rounded-md border border-slate-300 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="rounded-md bg-red-600 px-4 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {deleting ? 'Deleting…' : 'Delete link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}