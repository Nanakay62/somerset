import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { generateSlug } from '../lib/slug';
import { useAuth } from '../auth/AuthContext';
import CopyButton from './CopyButton';
import { cardCls, inputCls } from '../lib/ui';

const COMMON_MARKETS = ['US', 'GB', 'CA', 'GH', 'NG', 'KE', 'DE', 'FR', 'IN', 'AU'];
const URL_RE = /^https?:\/\/\S+$/i;

export default function CreateLinkForm({ onCreated }) {
  const { user } = useAuth();
  const [productName, setProductName] = useState('');
  const [defaultUrl, setDefaultUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [rows, setRows] = useState([]); // [{ country, url }]
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [createdUrl, setCreatedUrl] = useState(null);

  const addRow = (country = '') => setRows((r) => [...r, { country, url: '' }]);
  const updateRow = (i, patch) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const removeRow = (i) => setRows((rs) => rs.filter((_, idx) => idx !== i));

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCreatedUrl(null);

    if (!productName.trim()) return setError('Product name is required.');
    if (!URL_RE.test(defaultUrl.trim()))
      return setError('Default URL must be a full http(s) URL.');
    const seen = new Set();
    for (const r of rows) {
      const cc = r.country.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc))
        return setError('Country codes must be 2 letters (e.g. US, GH).');
      if (!URL_RE.test(r.url.trim()))
        return setError(`Enter a full http(s) URL for ${cc}.`);
      if (seen.has(cc)) return setError(`Duplicate country ${cc}.`);
      seen.add(cc);
    }
    if (customSlug && !/^[A-Za-z0-9_-]{3,64}$/.test(customSlug))
      return setError('Custom slug: 3–64 letters, numbers, - or _.');

    setBusy(true);
    try {
      const destinations = [
        { country_code: null, destination_url: defaultUrl.trim() },
        ...rows.map((r) => ({
          country_code: r.country.trim().toUpperCase(),
          destination_url: r.url.trim(),
        })),
      ];

      let link = null;
      if (customSlug) {
        const { data, error: err } = await supabase
          .from('links')
          .insert({ user_id: user.id, slug: customSlug, product_name: productName.trim() })
          .select()
          .single();
        if (err) throw err;
        link = data;
      } else {
        for (let attempt = 0; attempt < 3 && !link; attempt++) {
          const { data, error: err } = await supabase
            .from('links')
            .insert({ user_id: user.id, slug: generateSlug(), product_name: productName.trim() })
            .select()
            .single();
          if (err && err.code === '23505') continue; // slug collision, retry
          if (err) throw err;
          link = data;
        }
      }
      if (!link) throw new Error('Could not generate a unique slug — try a custom slug.');

      const { error: destErr } = await supabase
        .from('link_destinations')
        .insert(destinations.map((d) => ({ ...d, link_id: link.id })));
      if (destErr) throw destErr;

      setCreatedUrl(`${window.location.origin}/l/${link.slug}`);
      setProductName(''); setDefaultUrl(''); setCustomSlug(''); setRows([]);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={cardCls}>
      <h2 className="font-semibold text-slate-900">New smart link</h2>

      <div id="tour-create-link" className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Product name</span>
          <input
            value={productName} onChange={(e) => setProductName(e.target.value)}
            placeholder="e.g. Anker Soundcore headphones" className={inputCls}
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">
            Custom slug <span className="font-normal text-slate-400">(optional)</span>
          </span>
          <input
            value={customSlug} onChange={(e) => setCustomSlug(e.target.value)}
            placeholder="auto-generated if left blank" className={inputCls}
          />
        </label>
      </div>

      <label id="tour-default-url" className="mt-4 block">
        <span className="text-sm font-medium text-slate-700">
          Default destination{' '}
          <span className="font-normal text-slate-400">
            (required — used for any country without a specific match)
          </span>
        </span>
        <input
          value={defaultUrl} onChange={(e) => setDefaultUrl(e.target.value)}
          placeholder="https://www.amazon.com/dp/B0XXXXXXX?tag=yourtag-20"
          className={inputCls}
        />
      </label>

      <div id="tour-country-routing" className="mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-700">Country destinations</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {COMMON_MARKETS.filter((m) => !rows.some((r) => r.country === m)).map((m) => (
              <button
                key={m} type="button" onClick={() => addRow(m)}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:border-brand-700 hover:text-brand-700 active:bg-slate-50 transition-colors"
              >
                + {m}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="mt-2 text-xs sm:text-sm text-slate-400">
            Optional — add country-specific destinations (e.g. US → Amazon, GH → Jumia).
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={row.country} maxLength={2}
                  onChange={(e) => updateRow(i, { country: e.target.value.toUpperCase() })}
                  placeholder="US" className={`${inputCls} !mt-0 w-16 sm:w-20 shrink-0 text-center font-mono uppercase`}
                />
                <div className="min-w-0 flex-1">
                  <input
                    value={row.url}
                    onChange={(e) => updateRow(i, { url: e.target.value })}
                    placeholder="https://www.jumia.com.gh/…?affil=…"
                    className={`${inputCls} !mt-0`}
                  />
                </div>
                <button
                  type="button" onClick={() => removeRow(i)}
                  className="h-[38px] w-9 shrink-0 flex items-center justify-center rounded-md border border-slate-300 text-base text-slate-400 hover:border-red-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                  aria-label="Remove"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button" onClick={() => addRow()}
          className="mt-3 text-sm font-medium text-brand-700 hover:underline"
        >
          + Add country row
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <button
        type="submit" disabled={busy}
        className="mt-5 w-full sm:w-auto rounded-md bg-brand-700 px-5 py-2.5 sm:py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50 transition-colors"
      >
        {busy ? 'Creating…' : 'Create link'}
      </button>

      {createdUrl && (
        <div className="mt-4 flex flex-col gap-2 rounded-md border border-brand-200 bg-brand-50 p-3 sm:px-4 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <span className="text-xs sm:text-sm font-medium text-brand-800">Your link is live:</span>
              <code className="text-xs sm:text-sm font-semibold text-brand-900 break-all">{createdUrl}</code>
            </div>
            <CopyButton text={createdUrl} />
          </div>
          <span className="text-xs text-brand-700">
            Tip: append ?src=youtube (etc.) to track where clicks come from.
          </span>
        </div>
      )}
    </form>
  );
}