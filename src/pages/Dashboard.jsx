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
                    <RouterLink
                      to={`/links/${l.id}`}
                      className="shrink-0 inline-flex items-center text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 px-2.5 py-1 rounded transition-colors"
                    >
                      Analytics →
                    </RouterLink>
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
                    <th className="px-6 py-3" />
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
                        <RouterLink
                          to={`/links/${l.id}`}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          Analytics →
                        </RouterLink>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}