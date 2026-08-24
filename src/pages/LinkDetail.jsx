import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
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
  const [link, setLink] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [clicks, setClicks] = useState(null); // null = loading
  const [error, setError] = useState(null);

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
        <div className="flex items-center justify-between sm:justify-start gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 min-w-0 max-w-full">
          <code className="text-xs sm:text-sm text-slate-700 truncate min-w-0 flex-1">{shareUrl}</code>
          <CopyButton text={shareUrl} />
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
    </Layout>
  );
}