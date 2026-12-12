import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Alert, npr, Spinner, useAsync } from '../components/ui';
 

export function PaymentCallback() {
  const [params] = useSearchParams();
  const [result, setResult] = useState<{ paymentStatus: string; bookingStatus: string } | null>(null);
  const [error, setError] = useState('');
  const sent = useRef(false);
 
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const pidx = params.get('pidx');
    if (!pidx) return setError('Missing payment reference.');
    api<{ paymentStatus: string; bookingStatus: string }>('/payments/khalti/verify', { method: 'POST', body: { pidx } })
      .then(setResult)
      .catch((e: Error) => setError(e.message));
  }, [params]);
 
  const confirmed = result?.bookingStatus === 'confirmed';
  return (
    <div className="card checkout stack">
      <h2>{!result && !error ? 'Verifying payment…' : confirmed ? 'Booking confirmed' : 'Payment not completed'}</h2>
      {!result && !error && <Spinner />}
      <Alert>{error}</Alert>
      {result &&
        (confirmed ? (
          <Alert kind="success">Your deposit was verified by RoomNest and the landlord has been notified.</Alert>
        ) : result.paymentStatus === 'initiated' ? (
          <Alert kind="info">Khalti has not confirmed this payment yet. Check again in a moment from your bookings page.</Alert>
        ) : (
          <Alert>The payment was cancelled or failed. Your booking is still held, so you can retry from your bookings page.</Alert>
        ))}
      <Link to="/bookings" className="btn btn-primary" style={{ justifySelf: 'center' }}>
        Go to my bookings
      </Link>
    </div>
  );
}
 

export function MockCheckout() {
  const [params] = useSearchParams();
  const pidx = params.get('pidx') || '';
  const { data, error } = useAsync(() => api<{ amount: number; title: string; status: string }>(`/payments/mock/${encodeURIComponent(pidx)}`), [pidx]);
  const [busy, setBusy] = useState(false);
 
  const finish = async (outcome: 'Completed' | 'User canceled') => {
    setBusy(true);
    await api('/payments/mock/complete', { method: 'POST', body: { pidx, outcome } });
    const status = outcome === 'Completed' ? 'Completed' : 'User%20canceled';
    window.location.assign(`/payment/callback?pidx=${encodeURIComponent(pidx)}&status=${status}`);
  };
 
  return (
    <div className="card checkout stack">
      <div className="khalti-logo">khalti</div>
      <p className="muted small">Test checkout (sandbox mode — no real money moves)</p>
      <Alert>{error}</Alert>
      {data && (
        <>
          <p>{data.title}</p>
          <h2>{npr(data.amount)}</h2>
          {data.status !== 'initiated' ? (
            <Alert kind="info">This payment session is closed.</Alert>
          ) : (
            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="btn btn-primary" disabled={busy} onClick={() => finish('Completed')}>
                Pay {npr(data.amount)}
              </button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => finish('User canceled')}>
                Cancel
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}