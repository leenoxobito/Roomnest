import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import { PageHead } from '../components/Layout';
import { Alert, Empty, ListingCard, Spinner, useAsync } from '../components/ui';
import { ROOM_TYPES, type Listing } from '../types';
 
type Page = { items: Listing[]; total: number; page: number; pages: number };
const KEYS = ['q', 'area', 'roomType', 'minRent', 'maxRent', 'sort'] as const;
 
export default function Browse() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) || '';
  const [form, setForm] = useState(() => Object.fromEntries(KEYS.map((k) => [k, get(k)])) as Record<(typeof KEYS)[number], string>);
  const page = Number(get('page')) || 1;
 
  const areas = useAsync(() => api<{ areas: string[] }>('/listings/areas'), []);
  const { data, error, loading } = useAsync(
    () => api<Page>(`/listings${qs({ ...Object.fromEntries(params), limit: 12 })}`),
    [params.toString()]
  );
 
  const apply = (next: Record<string, string>) => {
    const p: Record<string, string> = {};
    Object.entries(next).forEach(([k, v]) => v && (p[k] = v));
    setParams(p);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    apply(form);
  };
  const set = (k: (typeof KEYS)[number]) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    if (e.target.tagName === 'SELECT') apply(next); // dropdowns apply immediately
  };
 
  return (
    <>
      <PageHead title="Browse rooms" subtitle="Search by area, budget and room type" />
      <form className="card filters" onSubmit={submit} aria-label="Search filters">
        <input className="input" placeholder="Search area or keyword" value={form.q} onChange={set('q')} aria-label="Keyword" />
        <select className="input" value={form.area} onChange={set('area')} aria-label="Area">
          <option value="">All areas</option>
          {areas.data?.areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <select className="input" value={form.roomType} onChange={set('roomType')} aria-label="Room type">
          <option value="">Any room type</option>
          {ROOM_TYPES.map((t) => (
            <option key={t} value={t}>
              {t[0].toUpperCase() + t.slice(1)}
            </option>
          ))}
        </select>
        <input className="input" type="number" min={0} step={500} placeholder="Min rent" value={form.minRent} onChange={set('minRent')} aria-label="Minimum rent" />
        <input className="input" type="number" min={0} step={500} placeholder="Max rent" value={form.maxRent} onChange={set('maxRent')} aria-label="Maximum rent" />
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <select className="input" value={form.sort} onChange={set('sort')} aria-label="Sort by">
            <option value="">Newest</option>
            <option value="rent_asc">Rent: low to high</option>
            <option value="rent_desc">Rent: high to low</option>
            <option value="rating">Top rated</option>
          </select>
          <button className="btn btn-primary">Search</button>
        </div>
      </form>
 
      <div className="mt">
        <Alert>{error}</Alert>
        {loading && !data ? (
          <Spinner />
        ) : data && data.items.length === 0 ? (
          <Empty>No rooms match these filters. Try widening your budget or area.</Empty>
        ) : (
          data && (
            <>
              <p className="muted small" style={{ marginBottom: 12 }}>
                {data.total} room{data.total === 1 ? '' : 's'} found
              </p>
              <div className="listing-grid" style={{ opacity: loading ? 0.6 : 1 }}>
                {data.items.map((l) => (
                  <ListingCard key={l._id} listing={l} />
                ))}
              </div>
              {data.pages > 1 && (
                <nav className="pagination" aria-label="Pagination">
                  <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => apply({ ...Object.fromEntries(params), page: String(page - 1) })}>
                    Previous
                  </button>
                  <span className="muted">
                    Page {data.page} of {data.pages}
                  </span>
                  <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => apply({ ...Object.fromEntries(params), page: String(page + 1) })}>
                    Next
                  </button>
                </nav>
              )}
            </>
          )
        )}
      </div>
    </>
  );
}