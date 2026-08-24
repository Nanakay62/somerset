import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import CountryChart from '../components/CountryChart';
import CopyButton from '../components/CopyButton';
import { supabase } from '../lib/supabase';
import { cardCls } from '../lib/ui';

function StatCard({ label, value, sub }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="text-xs sm:text-sm font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-xl sm:text-2xl font-semibold text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400 break-words">{sub}</div>}
    </div>
  );
}

export default function LinkDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [link, setLink] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [clicks, setClicks] = useState(null); // null = loading
  const [error, setError] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      // RLS returns nothing if this link isn't the user's
      const { data: linkRow } = await supabase
        .from('links').select('*').eq('id', id).maybeSingle();
      if (!alive) return;
      if (!linkRow) { setError('Link not found.'); return; }
      setLink(linkRow);

      const [{ data: destRows }, { data: clickRows }] = await Promise.all([
        supabase.from('link_destinations')
          .select('country_code,destination_url').eq('link_id', id),
        supabase.from('clicks')
          .select('country_code,channel,device_type')
          .eq('link_id', id)
          .order('clicked_at', { ascending: false })
          .limit(20000),
      ]);
      if (!alive) return;
      setDestinations(destRows ?? []);
      setClicks(clickRows ?? []);
    })();
    return () => { alive = false; };
  }, [id]);

  const stats = useMemo(() => {
    if (!clicks) return null;
    const byCountry = new Map();
    const byChannel = new Map();
    const byDevice = new Map();
    for (const c of clicks) {
      const inc = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
      inc(byCountry, c.country_code ?? 'Unknown');
      inc(byChannel, c.channel ?? '(direct)');
      inc(byDevice, c.device_type ?? 'unknown');
    }
    const sortDesc = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    return {
      total: clicks.length,
      byCountry: sortDesc(byCountry),
      byChannel: sortDesc(byChannel),
      byDevice: sortDesc(byDevice),
    };
  }, [clicks]);

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('links').delete().eq('id', id);
      if (error) throw error;
      navigate('/');
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete link.');
      setDeleting(false);
    }
  }

  if (error) return <Layout><p className="text-sm text-red-600">{error}</p></Layout>;
  if (!link || !stats) return <Layout><p className="text-sm text-slate-500">Loading…</p></Layout>;

  const shareUrl = `${window.location.origin}/l/${link.slug}`;
  const deviceSplit = stats.total
    ? stats.byDevice.map(([d, n]) => `${d} ${Math.round((n / stats.total) * 100)}%`).join(' · ')
    : '';

  return (
    <Layout>
      <RouterLink to="/" className="inline-flex items-center text-xs sm:text-sm font-medium text-slate-500 hover:text-slate-900">
        ← All links
      </RouterLink>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 break-words">{link.product_name}</h1>
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-between sm:justify-start gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 min-w-0 max-w-full">
            <code className="text-xs sm:text-sm text-slate-700 truncate min-w-0 flex-1">{shareUrl}</code>
            <CopyButton text={shareUrl} />
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition-colors shadow-2xs"
            title="Delete link"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5 text-red-500">
              <path fillRule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.074l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 1 1-1.498-.074l.275-5.5a.75.75 0 0 1 .786-.713Z" clipRule="evenodd" />
            </svg>
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className="mt-5 sm:mt-6 grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-3">
        <StatCard label="Total clicks" value={stats.total.toLocaleString()} sub={deviceSplit} />
        <StatCard
          label="Top country"
          value={stats.byCountry[0]?.[0] ?? '—'}
          sub={stats.byCountry[0] ? `${stats.byCountry[0][1]} clicks` : 'No data yet'}
        />
        <StatCard
          label="Channels"
          value={stats.byChannel.length}
          sub={stats.byChannel[0] ? `Top: ${stats.byChannel[0][0]}` : 'No data yet'}
        />
      </div>

      <div className="mt-5 sm:mt-6 grid gap-5 sm:gap-6 grid-cols-1 lg:grid-cols-5">
        <div className={cardCls + ' lg:col-span-3 min-w-0'}>
          <h2 className="font-semibold text-slate-900 text-sm sm:text-base">Clicks by country</h2>
          <div className="mt-4">
            <CountryChart data={stats.byCountry} />
          </div>
        </div>

        <div className={cardCls + ' lg:col-span-2 min-w-0'}>
          <h2 className="font-semibold text-slate-900 text-sm sm:text-base">Clicks by channel (src)</h2>
          {stats.total === 0 ? (
            <p className="mt-4 text-xs sm:text-sm text-slate-400">
              No clicks yet. Append ?src=youtube, ?src=tiktok, etc. to your link to tag traffic.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="pb-2 font-medium">Channel</th>
                    <th className="pb-2 font-medium">Clicks</th>
                    <th className="pb-2 font-medium">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.byChannel.map(([name, n]) => (
                    <tr key={name}>
                      <td className="py-2 font-medium text-slate-900 break-words">{name}</td>
                      <td className="py-2 text-slate-700 whitespace-nowrap">{n}</td>
                      <td className="py-2 text-slate-500 whitespace-nowrap">
                        {Math.round((n / stats.total) * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className={cardCls + ' mt-5 sm:mt-6'}>
        <h2 className="font-semibold text-slate-900 text-sm sm:text-base">Destinations</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {[...destinations]
            .sort((a, b) => (a.country_code ?? '').localeCompare(b.country_code ?? ''))
            .map((d) => (
              <li key={d.country_code ?? 'default'} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 py-2.5 min-w-0">
                <span
                  className={
                    d.country_code
                      ? 'w-16 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-center text-xs font-semibold text-slate-700'
                      : 'w-16 shrink-0 rounded bg-brand-100 px-2 py-0.5 text-center text-xs font-semibold text-brand-800'
                  }
                >
                  {d.country_code ?? 'Default'}
                </span>
                <span className="truncate text-xs sm:text-sm text-slate-600 min-w-0 flex-1 break-all sm:break-normal" title={d.destination_url}>
                  {d.destination_url}
                </span>
              </li>
            ))}
        </ul>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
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
              Are you sure you want to delete <strong className="text-slate-900">{link.product_name}</strong>? This will permanently remove its routing destinations and all click analytics.
            </p>

            {deleteError && (
              <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-600">{deleteError}</p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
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