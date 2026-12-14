import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Flag } from "lucide-react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { PageHead } from "../components/Layout";
import {
  Alert,
  fmtDate,
  npr,
  Rating,
  Spinner,
  StatusPill,
  useAsync,
} from "../components/ui";
import type { Listing, Review } from "../types";

const today = () => new Date().toISOString().slice(0, 10);

function Gallery({ photos }: { photos: string[] }) {
  const [zoom, setZoom] = useState<string | null>(null);
  if (!photos.length)
    return (
      <div className="gallery" style={{ gridTemplateColumns: "1fr" }}>
        <div className="empty">No photos yet</div>
      </div>
    );
  return (
    <>
      <div
        className="gallery"
        style={photos.length === 1 ? { gridTemplateColumns: "1fr" } : undefined}
      >
        <img
          src={photos[0]}
          alt="Room photo 1"
          onClick={() => setZoom(photos[0])}
        />
        {photos.length > 1 && (
          <div>
            {photos.slice(1, 3).map((p, i) => (
              <img
                key={p}
                src={p}
                alt={`Room photo ${i + 2}`}
                onClick={() => setZoom(p)}
              />
            ))}
          </div>
        )}
      </div>
      {photos.length > 3 && (
        <div className="row mt">
          {photos.slice(3).map((p, i) => (
            <img
              key={p}
              src={p}
              alt={`Room photo ${i + 4}`}
              style={{
                width: 96,
                height: 64,
                objectFit: "cover",
                borderRadius: 8,
                cursor: "zoom-in",
              }}
              onClick={() => setZoom(p)}
            />
          ))}
        </div>
      )}
      {zoom && (
        <div
          className="lightbox"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-label="Photo preview"
        >
          <img src={zoom} alt="Room photo enlarged" />
        </div>
      )}
    </>
  );
}

function RequestForm({ listing }: { listing: Listing }) {
  const navigate = useNavigate();
  const [moveIn, setMoveIn] = useState(() => {
    const from = listing.availableFrom?.slice(0, 10);
    return from && from > today() ? from : today();
  });
  const [months, setMonths] = useState(6);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/bookings", {
        method: "POST",
        body: { listingId: listing._id, moveIn, months, note },
      });
      navigate("/bookings");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const message = (err as Error).message;

        if (message.includes("already have an active booking")) {
          setError(
            "You already have an active request for this room. Please check My Bookings.",
          );
        } else {
          setError(
            "Sorry! This room is no longer available for your selected dates. Please try another room or choose different dates.",
          );
        }
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card stack sticky" onSubmit={submit} style={{ gap: 14 }}>
      <div>
        <span className="price" style={{ fontSize: 22 }}>
          {npr(listing.rent)}
        </span>
        <span className="muted"> / month</span>
        <p className="muted small">
          Deposit {npr(listing.deposit)}, paid through Khalti after the landlord
          accepts.
        </p>
      </div>
      <label className="field">
        <span>Move-in date</span>
        <input
          className="input"
          type="date"
          min={today()}
          value={moveIn}
          onChange={(e) => setMoveIn(e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span>Duration</span>
        <select
          className="input"
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5, 6, 9, 12, 18, 24].map((m) => (
            <option key={m} value={m}>
              {m} month{m > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Note to landlord (optional)</span>
        <textarea
          className="input"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. I'm a 2nd-year student at Pulchowk Campus"
        />
      </label>
      <Alert>{error}</Alert>
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Sending…" : "Request this room"}
      </button>
    </form>
  );
}

function ReportButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = await api<{ message: string }>(`/listings/${id}/report`, {
        method: "POST",
        body: { reason },
      });
      setMsg({ kind: "success", text: r.message });
      setOpen(false);
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  };
  return (
    <div className="mt">
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {open ? (
        <form onSubmit={submit} className="stack mt" style={{ gap: 10 }}>
          <textarea
            className="input"
            required
            minLength={5}
            maxLength={500}
            placeholder="What's wrong with this listing?"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-label="Report reason"
          />
          <div className="row">
            <button className="btn btn-danger btn-sm">Submit report</button>
            <button
              type="button"
              className="link-btn"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        msg?.kind !== "success" && (
          <button
            className="link-btn"
            onClick={() => setOpen(true)}
            style={{ color: "var(--muted)" }}
          >
            <Flag size={13} style={{ verticalAlign: -2 }} /> Report this listing
          </button>
        )
      )}
    </div>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading } = useAsync(
    () =>
      api<{
        listing: Listing;
        reviews: Review[];
        landlord: { name: string } | null;
      }>(`/listings/${id}`),
    [id],
  );
  if (loading) return <Spinner />;
  if (error || !data) return <Alert>{error || "Listing not found"}</Alert>;
  const { listing, reviews, landlord } = data;
  const hasMap = listing.lat != null && listing.lng != null;
  const d = 0.006;

  return (
    <>
      <PageHead
        title={listing.title}
        subtitle={`${listing.address ? `${listing.address}, ` : ""}${listing.area}, ${listing.city}`}
      >
        {listing.status !== "published" && (
          <StatusPill status={listing.status} />
        )}
      </PageHead>
      <Link
        to={user?.role === "landlord" ? "/my-listings" : "/browse"}
        className="small"
        style={{
          display: "inline-flex",
          gap: 6,
          marginBottom: 12,
          alignItems: "center",
        }}
      >
        <ArrowLeft size={14} /> Back
      </Link>
      <Gallery photos={listing.photos} />

      <div className="detail">
        <div className="stack">
          <div className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <Rating avg={listing.ratingAvg} count={listing.ratingCount} />
              {landlord && (
                <span className="muted small">Listed by {landlord.name}</span>
              )}
            </div>
            <div className="facts">
              <div className="fact">
                <small>Room type</small>
                <b style={{ textTransform: "capitalize" }}>
                  {listing.roomType}
                </b>
              </div>
              <div className="fact">
                <small>Beds</small>
                <b>{listing.beds}</b>
              </div>
              <div className="fact">
                <small>Available from</small>
                <b>
                  {listing.availableFrom
                    ? fmtDate(listing.availableFrom)
                    : "Now"}
                </b>
              </div>
            </div>
            {listing.description && (
              <p style={{ whiteSpace: "pre-line", lineHeight: 1.7 }}>
                {listing.description}
              </p>
            )}
            {listing.amenities.length > 0 && (
              <>
                <h3 className="mt" style={{ fontSize: 15, marginBottom: 10 }}>
                  Amenities
                </h3>
                <div className="chips">
                  {listing.amenities.map((a) => (
                    <span key={a} className="chip">
                      {a}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          {hasMap && (
            <div className="card">
              <div className="card-head">
                <h3>Location</h3>
                <a
                  className="small"
                  href={`https://www.openstreetmap.org/?mlat=${listing.lat}&mlon=${listing.lng}#map=16/${listing.lat}/${listing.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in OpenStreetMap
                </a>
              </div>
              <iframe
                className="map"
                title="Room location map"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${listing.lng! - d},${listing.lat! - d},${listing.lng! + d},${listing.lat! + d}&layer=mapnik&marker=${listing.lat},${listing.lng}`}
              />
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <h3>Reviews</h3>
              <small>{reviews.length} from completed stays</small>
            </div>
            {reviews.length === 0 && <p className="muted">No reviews yet.</p>}
            {reviews.map((r) => (
              <div className="review" key={r._id}>
                <div
                  className="row"
                  style={{ justifyContent: "space-between" }}
                >
                  <b>{r.studentId?.name || "Student"}</b>
                  <span className="rating">{"★".repeat(r.rating)}</span>
                </div>
                {r.comment && (
                  <p className="muted" style={{ marginTop: 4 }}>
                    {r.comment}
                  </p>
                )}
                <small className="muted">{fmtDate(r.createdAt)}</small>
              </div>
            ))}
          </div>
        </div>

        <div>
          {user?.role === "student" && listing.status === "published" ? (
            <>
              <RequestForm listing={listing} />
              <ReportButton id={listing._id} />
            </>
          ) : (
            <div className="card">
              <span className="price" style={{ fontSize: 22 }}>
                {npr(listing.rent)}
              </span>
              <span className="muted"> / month</span>
              <p className="muted small">Deposit {npr(listing.deposit)}</p>
              {listing.hiddenReason && (
                <Alert>Hidden by admin: {listing.hiddenReason}</Alert>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
