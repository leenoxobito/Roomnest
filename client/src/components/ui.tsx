import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import type { Booking, Listing } from "../types";

export const npr = (n: number) => `NPR ${n.toLocaleString("en-US")}`;
export const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const timeAgo = (d: string) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return fmtDate(d);
};
export const photoUrl = (l: Pick<Listing, "photos">) => l.photos[0] || "";

// Loads data on mount / when deps change; reload() refetches.
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(() => {
    setLoading(true);
    return run()
      .then((d) => (setData(d), setError(null)))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [run]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}

export const Spinner = () => (
  <div className="spinner" role="status" aria-label="Loading" />
);
export const Alert = ({
  kind = "error",
  children,
}: {
  kind?: "error" | "success" | "info";
  children: ReactNode;
}) =>
  children ? (
    <div
      className={`alert ${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  ) : null;
export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="empty-state">{children}</div>
);

const LABELS: Record<string, string> = {
  payment_pending: "payment pending",
  payment_failed: "payment failed",
  requested: "pending",
};
export const StatusPill = ({ status }: { status: string }) => (
  <span className={`pill ${status === "requested" ? "pending" : status}`}>
    {LABELS[status] || status}
  </span>
);

export function StatCard({
  label,
  value,
  icon,
  delta,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  delta?: { text: string; down?: boolean } | null;
}) {
  return (
    <div className="card stat">
      <div>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {delta && (
          <span className={`delta ${delta.down ? "down" : ""}`}>
            {delta.text}
          </span>
        )}
      </div>
      {icon && <div className="stat-icon">{icon}</div>}
    </div>
  );
}

const STEPS = ["Requested", "Accepted", "Paid", "Completed"];
const STEP_INDEX: Record<string, number> = {
  requested: 0,
  accepted: 1,
  payment_pending: 1,
  payment_failed: 1,
  confirmed: 2,
  completed: 3,
};
export function BookingStepper({ status }: { status: Booking["status"] }) {
  const current = STEP_INDEX[status] ?? -1;
  return (
    <div className="stepper" aria-label={`Booking progress: ${status}`}>
      {STEPS.map((s, i) => (
        <div
          key={s}
          className={`step ${i <= current ? "done" : ""} ${i === current ? "current" : ""}`}
        >
          <div className="dot" />
          <span>{s}</span>
        </div>
      ))}
    </div>
  );
}

export function Rating({ avg, count }: { avg: number; count: number }) {
  if (!count) return <span className="muted small">No reviews yet</span>;
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" /> {avg.toFixed(1)}{" "}
      <span className="muted">({count})</span>
    </span>
  );
}

export function StarInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="stars" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={n <= value ? "on" : ""}
          onClick={() => onChange(n)}
          aria-label={`${n} star`}
          aria-checked={n === value}
          role="radio"
        >
          <Star size={22} fill={n <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <Link to={`/listings/${listing._id}`} className="listing-card">
      <div
        className="thumb"
        style={{
          backgroundImage: listing.photos[0]
            ? `url(${listing.photos[0]})`
            : undefined,
        }}
      >
        <span className="pill">{listing.roomType}</span>
      </div>
      <div className="body">
        <h4>{listing.title}</h4>
        <span className="muted small">
          {listing.area}, {listing.city}
        </span>
        <div
          className="row"
          style={{ justifyContent: "space-between", marginTop: 6 }}
        >
          <span className="price">
            {npr(listing.rent)} <small>/ month</small>
          </span>
          <Rating avg={listing.ratingAvg} count={listing.ratingCount} />
        </div>
      </div>
    </Link>
  );
}

// ---------- Charts (plain SVG) ----------
type Point = { label: string; value: number };
const W = 640;
const H = 220;
const PAD = { l: 36, r: 16, t: 22, b: 28 };
const niceMax = (max: number) => {
  if (max <= 0) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return Math.ceil(max / step) * step;
};

function Axes({
  max,
  n,
  labels,
}: {
  max: number;
  n: number;
  labels: string[];
}) {
  const ys = [0, 0.25, 0.5, 0.75, 1];
  const ih = H - PAD.t - PAD.b;
  const iw = W - PAD.l - PAD.r;
  return (
    <>
      {ys.map((f) => {
        const y = PAD.t + ih * (1 - f);
        return (
          <g key={f}>
            <line
              className="grid-line"
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y}
              y2={y}
            />
            <text x={PAD.l - 8} y={y + 4} textAnchor="end">
              {Math.round(max * f)}
            </text>
          </g>
        );
      })}
      {labels.map((l, i) => (
        <text
          key={l + i}
          x={PAD.l + (iw * (i + 0.5)) / n}
          y={H - 8}
          textAnchor="middle"
        >
          {l}
        </text>
      ))}
    </>
  );
}

export function LineChart({ data, label }: { data: Point[]; label: string }) {
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const pts = data.map(
    (d, i) =>
      [
        PAD.l + (iw * (i + 0.5)) / data.length,
        PAD.t + ih * (1 - d.value / max),
      ] as const,
  );
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  const area = `${line} L${pts.at(-1)![0]},${PAD.t + ih} L${pts[0][0]},${PAD.t + ih} Z`;
  const last = pts.length - 1;
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Axes max={max} n={data.length} labels={data.map((d) => d.label)} />
      <path d={area} fill="url(#area)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
      {pts.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i === last ? 6 : 4}
          fill={i === last ? "var(--accent)" : "var(--bg)"}
          stroke="var(--accent)"
          strokeWidth="2"
        >
          <title>{`${data[i].label}: ${data[i].value}`}</title>
        </circle>
      ))}
      <text
        className="value-label"
        x={pts[last][0]}
        y={pts[last][1] - 12}
        textAnchor="middle"
      >
        {data[last].value}
      </text>
    </svg>
  );
}

export function BarChart({ data, label }: { data: Point[]; label: string }) {
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / data.length;
  const bw = Math.min(28, slot * 0.5);
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
    >
      <Axes max={max} n={data.length} labels={data.map((d) => d.label)} />
      {data.map((d, i) => {
        const h = (ih * d.value) / max;
        const x = PAD.l + slot * (i + 0.5) - bw / 2;
        return (
          <g key={i}>
            <rect
              x={x}
              y={PAD.t + ih - h}
              width={bw}
              height={h}
              rx="5"
              fill="var(--accent)"
            >
              <title>{`${d.label}: ${d.value}`}</title>
            </rect>
            <text
              className="value-label"
              x={x + bw / 2}
              y={PAD.t + ih - h - 6}
              textAnchor="middle"
            >
              {d.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
