import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Clock, Home, PieChart, Plus } from 'lucide-react';
import { api, qs } from '../api';
import { useAuth } from '../auth';
import { PageHead } from '../components/Layout';
import { Alert, BarChart, Empty, fmtDate, LineChart, npr, Spinner, StatCard, StatusPill, useAsync } from '../components/ui';
import type { Booking, Listing, Payment } from '../types';
 
type Stats = {
  activeListings: number;
  newListingsThisMonth: number;
  pendingRequests: number;
  revenueThisMonth: number;
  revenueChangePct: number | null;
  occupancyPct: number;
  series: { month: string; revenue: number; bookings: number }[];
};
 
function ApprovalNotice() {
  const { user } = useAuth();
  if (user?.landlordApproved) return null;
  return (
    <div className="mt" style={{ marginBottom: 16 }}>
      <Alert kind="info">Your landlord account is awaiting admin approval. You can prepare draft listings in the meantime.</Alert>
    </div>
  );
}
 
export function LandlordDashboard() {
  const { data, error, loading } = useAsync(() => api<Stats>('/landlord/stats'), []);
  if (loading) return <Spinner />;
  if (error || !data) return <Alert>{error}</Alert>;
  const pct = data.revenueChangePct;
  return (
    <>
      <PageHead title="Dashboard" subtitle="How your listings are doing" />
      <ApprovalNotice />
      <div className="grid grid-2">
        <StatCard
          label="Active listings"
          value={data.activeListings}
          icon={<Home size={18} />}
          delta={data.newListingsThisMonth ? { text: `+${data.newListingsThisMonth} this month` } : null}
        />
        <StatCard label="Pending requests" value={data.pendingRequests} icon={<Clock size={18} />} />
        <StatCard
          label="Revenue this month"
          value={npr(data.revenueThisMonth)}
          icon={<Banknote size={18} />}
          delta={pct != null ? { text: `${pct >= 0 ? '+' : ''}${pct}% vs last month`, down: pct < 0 } : null}
        />
        <StatCard label="Average occupancy" value={`${data.occupancyPct}%`} icon={<PieChart size={18} />} />
      </div>
      <div className="card mt">
        <div className="card-head">
          <h3>Revenue per month</h3>
          <small>NPR thousands · verified deposits</small>
        </div>
        <LineChart label="Revenue per month" data={data.series.map((s) => ({ label: s.month, value: Math.round(s.revenue / 100) / 10 }))} />
      </div>
      <div className="card mt">
        <div className="card-head">
          <h3>Bookings per month</h3>
          <small>Requests received</small>
        </div>
        <BarChart label="Bookings per month" data={data.series.map((s) => ({ label: s.month, value: s.bookings }))} />
      </div>
    </>
  );
}
 
export function MyListings() {
  const { data, error, loading, reload } = useAsync(() => api<{ items: Listing[] }>('/listings/mine'), []);
  const [actionError, setActionError] = useState('');
  const remove = async (l: Listing) => {
    if (!confirm(`Remove "${l.title}"? This cannot be undone.`)) return;
    try {
      await api(`/listings/${l._id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };
  const toggle = async (l: Listing) => {
    try {
      await api(`/listings/${l._id}`, { method: 'PATCH', body: { status: l.status === 'published' ? 'draft' : 'published' } });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };
 
  return (
    <>
      <PageHead title="My listings" subtitle="Create, edit, publish and remove rooms">
        <Link to="/my-listings/new" className="btn btn-primary">
          <Plus size={16} /> New listing
        </Link>
      </PageHead>
      <ApprovalNotice />
      <Alert>{error || actionError}</Alert>
      {loading ? (
        <Spinner />
      ) : !data?.items.length ? (
        <Empty>
          No listings yet. <Link to="/my-listings/new">Create your first room</Link>.
        </Empty>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th />
                <th>Room</th>
                <th>Rent</th>
                <th>Status</th>
                <th>Rating</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l._id}>
                  <td>{l.photos[0] ? <img className="thumb-sm" src={l.photos[0]} alt="" /> : <div className="thumb-sm" />}</td>
                  <td>
                    <Link to={`/listings/${l._id}`} style={{ color: 'inherit', fontWeight: 600 }}>
                      {l.title}
                    </Link>
                    <div className="muted small">{l.area}</div>
                  </td>
                  <td>{npr(l.rent)}</td>
                  <td>
                    <StatusPill status={l.status} />
                    {l.hiddenReason && <div className="muted small">{l.hiddenReason}</div>}
                  </td>
                  <td className="small">{l.ratingCount ? `★ ${l.ratingAvg.toFixed(1)} (${l.ratingCount})` : '—'}</td>
                  <td>
                    <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      {l.status !== 'hidden' && (
                        <button className="btn btn-ghost btn-sm" onClick={() => toggle(l)}>
                          {l.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                      )}
                      <Link to={`/my-listings/${l._id}/edit`} className="btn btn-ghost btn-sm">
                        Edit
                      </Link>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(l)}>
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
 
const TABS = [
  ['', 'All'],
  ['requested', 'Pending'],
  ['accepted', 'Accepted'],
  ['confirmed', 'Confirmed'],
  ['completed', 'Completed'],
] as const;
 
export function LandlordRequests() {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const bookings = useAsync(() => api<{ items: Booking[] }>(`/bookings${qs({ status })}`), [status]);
  const payments = useAsync(() => api<{ items: Payment[] }>('/payments'), []);
 
  const decide = async (b: Booking, action: 'accept' | 'decline') => {
    if (action === 'decline' && !confirm(`Decline ${b.studentId.name}'s request?`)) return;
    setError('');
    try {
      await api(`/bookings/${b._id}/${action}`, { method: 'POST' });
      bookings.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
 
  return (
    <>
      <PageHead title="Bookings" subtitle="Review requests and track deposit payments" />
      <div className="tabs" role="group" aria-label="Filter by status">
        {TABS.map(([v, label]) => (
          <button key={v} aria-pressed={status === v} onClick={() => setStatus(v)}>
            {label}
          </button>
        ))}
      </div>
      <Alert>{error || bookings.error}</Alert>
      <div className="card table-wrap">
        {bookings.loading ? (
          <Spinner />
        ) : !bookings.data?.items.length ? (
          <Empty>No bookings here yet.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Room</th>
                <th>Stay</th>
                <th>Deposit</th>
                <th>Status</th>
                <th>Payment</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {bookings.data.items.map((b) => (
                <tr key={b._id}>
                  <td>
                    <b>{b.studentId.name}</b>
                    <div className="muted small">{b.studentId.email}</div>
                    {b.note && <div className="small" style={{ maxWidth: 220, marginTop: 4 }}>“{b.note}”</div>}
                  </td>
                  <td>{b.listingId.title}</td>
                  <td className="small">
                    {fmtDate(b.moveIn)} → {fmtDate(b.endDate)}
                    <div className="muted">
                      {b.months} month{b.months > 1 ? 's' : ''}
                    </div>
                  </td>
                  <td>{npr(b.deposit)}</td>
                  <td>
                    <StatusPill status={b.status} />
                  </td>
                  <td>{b.payment ? <StatusPill status={b.payment.status === 'completed' ? 'verified' : b.payment.status} /> : <span className="muted small">—</span>}</td>
                  <td>
                    {b.status === 'requested' && (
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <button className="btn btn-primary btn-sm" onClick={() => decide(b, 'accept')}>
                          Accept
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => decide(b, 'decline')}>
                          Decline
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
 
      <div className="card mt table-wrap">
        <div className="card-head">
          <h3>Deposit payments</h3>
          <small>Paid by students through Khalti and verified by RoomNest</small>
        </div>
        {!payments.data?.items.length ? (
          <Empty>No payments yet.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Student</th>
                <th>Room</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {payments.data.items.map((p) => (
                <tr key={p._id}>
                  <td className="small">{fmtDate(p.paidAt || p.createdAt)}</td>
                  <td>{p.studentId?.name}</td>
                  <td>{p.bookingId?.listingId?.title}</td>
                  <td>{npr(p.amount)}</td>
                  <td>
                    <StatusPill status={p.status === 'completed' ? 'verified' : p.status} />
                  </td>
                  <td className="muted small">{p.transactionId || p.providerRef.slice(0, 14)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}