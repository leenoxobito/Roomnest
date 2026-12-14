import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Clock, MessageSquare } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { PageHead } from "../components/Layout";
import {
  Alert,
  BookingStepper,
  Empty,
  fmtDate,
  npr,
  Spinner,
  StarInput,
  StatCard,
  StatusPill,
  useAsync,
} from "../components/ui";
import type { Booking } from "../types";

const PAYABLE = ["accepted", "payment_pending", "payment_failed"];
const CANCELLABLE = ["requested", ...PAYABLE];

export async function startPayment(bookingId: string) {
  const { paymentUrl } = await api<{ paymentUrl: string }>(
    "/payments/khalti/initiate",
    { method: "POST", body: { bookingId } },
  );
  window.location.assign(paymentUrl);
}

function ReviewForm({
  booking,
  onDone,
}: {
  booking: Booking;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api("/reviews", {
        method: "POST",
        body: { bookingId: booking._id, rating, comment },
      });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <form onSubmit={submit} className="stack mt" style={{ gap: 10 }}>
      <StarInput value={rating} onChange={setRating} />
      <textarea
        className="input"
        placeholder="How was your stay?"
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        aria-label="Review comment"
      />
      <Alert>{error}</Alert>
      <button
        className="btn btn-primary btn-sm"
        style={{ justifySelf: "start" }}
      >
        Submit review
      </button>
    </form>
  );
}

function BookingRow({
  b,
  reload,
  onError,
}: {
  b: Booking;
  reload: () => void;
  onError: (m: string) => void;
}) {
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const act = (fn: () => Promise<unknown>) => async () => {
    setBusy(true);
    try {
      await fn();
      reload();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const cancel = act(async () => {
    if (confirm("Cancel this booking request?"))
      await api(`/bookings/${b._id}/cancel`, { method: "POST" });
  });
  const failed = b.status === "payment_failed";

  return (
    <div className="booking">
      <div className="booking-top">
        <div>
          <h4>
            <Link
              to={`/listings/${b.listingId._id}`}
              style={{ color: "inherit" }}
            >
              {b.listingId.title}
            </Link>
          </h4>
          <p className="meta">
            Move in {fmtDate(b.moveIn)} for {b.months} month
            {b.months > 1 ? "s" : ""}. Deposit {npr(b.deposit)}
          </p>
        </div>
        <StatusPill status={b.status} />
      </div>
      {!["declined", "cancelled"].includes(b.status) && (
        <BookingStepper status={b.status} />
      )}
      {failed && (
        <Alert>Payment was not completed. You can retry or cancel.</Alert>
      )}
      <div className="booking-actions" style={{ marginTop: 8 }}>
        {PAYABLE.includes(b.status) && (
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={act(() => startPayment(b._id))}
          >
            {failed
              ? "Retry payment"
              : b.status === "payment_pending"
                ? "Continue payment"
                : "Pay deposit with Khalti"}
          </button>
        )}
        {CANCELLABLE.includes(b.status) && (
          <button className="link-btn" disabled={busy} onClick={cancel}>
            Cancel request
          </button>
        )}
        {b.status === "completed" && !b.reviewed && !reviewing && (
          <button className="link-btn" onClick={() => setReviewing(true)}>
            Review this stay
          </button>
        )}
        {b.status === "completed" && b.reviewed && (
          <span className="muted small">Reviewed ✓</span>
        )}
      </div>
      {reviewing && <ReviewForm booking={b} onDone={reload} />}
    </div>
  );
}

export default function StudentBookings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(() => api<{ items: Booking[] }>("/bookings"), []);
  const items = data?.items ?? [];
  const toPay = items.find(
    (b) =>
      b.status === "accepted" ||
      b.status === "payment_pending" ||
      b.status === "payment_failed",
  );

  return (
    <>
      <PageHead
        title={`Hi, ${user?.name.split(" ")[0]}`}
        subtitle="Find a room and keep track of your bookings"
      />
      <form
        className="searchbar"
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/browse${q ? `?q=${encodeURIComponent(q)}` : ""}`);
        }}
      >
        <input
          className="input"
          placeholder="Search area or keyword"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search area or keyword"
        />
        <button className="btn btn-primary">Search</button>
      </form>

      {toPay && (
        <div className="banner mt">
          <div>
            <h3>
              {toPay.status === "accepted"
                ? "Your request was accepted"
                : "Your payment did not go through"}
            </h3>
            <p>
              Pay the {npr(toPay.deposit)} deposit to hold{" "}
              {toPay.listingId.title}.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() =>
              startPayment(toPay._id).catch((e) => setError(e.message))
            }
          >
            Pay deposit with Khalti
          </button>
        </div>
      )}

      <div className="grid grid-3 mt">
        <StatCard
          label="Active bookings"
          value={items.filter((b) => b.status === "confirmed").length}
          icon={<Check size={18} />}
        />
        <StatCard
          label="Waiting for a reply"
          value={items.filter((b) => b.status === "requested").length}
          icon={<Clock size={18} />}
        />
        <div
          className="card stat future"
          title="Messaging is planned for a later release"
        >
          <span>Messages — future feature</span>
          <MessageSquare size={18} />
        </div>
      </div>

      <div className="card mt">
        <div className="card-head">
          <h3>My bookings</h3>
          <small>Latest first</small>
        </div>
        <Alert>{error || loadError}</Alert>
        {loading && !data ? (
          <Spinner />
        ) : items.length === 0 ? (
          <Empty>
            No bookings yet. <Link to="/browse">Browse rooms</Link> to send your
            first request.
          </Empty>
        ) : (
          items.map((b) => (
            <BookingRow key={b._id} b={b} reload={reload} onError={setError} />
          ))
        )}
      </div>
    </>
  );
}
