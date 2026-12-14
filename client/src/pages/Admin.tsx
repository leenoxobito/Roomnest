import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Banknote,
  CalendarDays,
  Flag,
  Home,
  ShieldCheck,
  Users,
} from "lucide-react";
import { api, qs } from "../api";
import { PageHead } from "../components/Layout";
import {
  Alert,
  Empty,
  fmtDate,
  npr,
  Spinner,
  StatCard,
  StatusPill,
  useAsync,
} from "../components/ui";
import type { Listing, Report, User } from "../types";

type Stats = {
  users: Record<string, number>;
  listings: Record<string, number>;
  bookings: Record<string, number>;
  depositsCollected: number;
  openReports: number;
  pendingLandlords: number;
};
const sum = (o: Record<string, number>) =>
  Object.values(o).reduce((a, b) => a + b, 0);

// Runs an admin action, then reloads; surfaces errors.
function useAction(reload: () => void) {
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return { error, run };
}

export function AdminOverview() {
  const { data, error, loading } = useAsync(
    () => api<Stats>("/admin/stats"),
    [],
  );
  if (loading) return <Spinner />;
  if (!data) return <Alert>{error}</Alert>;
  return (
    <>
      <PageHead
        title="Platform overview"
        subtitle="Users, listings, bookings and moderation at a glance"
      />
      <div className="grid grid-3">
        <StatCard
          label="Users"
          value={sum(data.users)}
          icon={<Users size={18} />}
        />
        <StatCard
          label="Published listings"
          value={data.listings.published || 0}
          icon={<Home size={18} />}
        />
        <StatCard
          label="Bookings"
          value={sum(data.bookings)}
          icon={<CalendarDays size={18} />}
        />
        <StatCard
          label="Deposits collected"
          value={npr(data.depositsCollected)}
          icon={<Banknote size={18} />}
        />
        <StatCard
          label="Landlords awaiting approval"
          value={data.pendingLandlords}
          icon={<ShieldCheck size={18} />}
        />
        <StatCard
          label="Open reports"
          value={data.openReports}
          icon={<Flag size={18} />}
        />
      </div>
      <div className="grid grid-3 mt">
        {(
          [
            ["Users by role", data.users],
            ["Listings by status", data.listings],
            ["Bookings by status", data.bookings],
          ] as const
        ).map(([title, rows]) => (
          <div className="card" key={title}>
            <div className="card-head">
              <h3>{title}</h3>
            </div>
            {Object.entries(rows).map(([k, v]) => (
              <div
                className="row"
                key={k}
                style={{ justifyContent: "space-between", padding: "6px 0" }}
              >
                <StatusPill status={k} />
                <b>{v}</b>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function UserTable({
  users,
  onChange,
  landlordMode,
}: {
  users: User[];
  onChange: (u: User, body: object) => void;
  landlordMode?: boolean;
}) {
  if (!users.length) return <Empty>Nobody here.</Empty>;

  const rejectLandlord = (user: User) => {
    const reason = window.prompt(`Why are you rejecting ${user.name}?`);

    if (reason === null) return;

    if (reason.trim().length < 5) {
      window.alert("Please enter a reason with at least 5 characters.");
      return;
    }

    onChange(user, { rejectionReason: reason.trim() });
  };

  return (
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Email</th>
          <th>Role</th>
          <th>Joined</th>
          <th>Status</th>
          <th />
        </tr>
      </thead>

      <tbody>
        {users.map((u) => {
          const approvalStatus =
            u.landlordApprovalStatus ||
            (u.landlordApproved ? "approved" : "pending");

          return (
            <tr key={u._id}>
              <td>
                <b>{u.name}</b>
                {!u.isVerified && (
                  <div className="muted small">email not verified</div>
                )}
                {approvalStatus === "rejected" && u.rejectionReason && (
                  <div className="muted small">Reason: {u.rejectionReason}</div>
                )}
              </td>

              <td className="small">{u.email}</td>

              <td style={{ textTransform: "capitalize" }}>{u.role}</td>

              <td className="small">{fmtDate(u.createdAt)}</td>

              <td>
                {u.role === "landlord" && (
                  <StatusPill status={approvalStatus} />
                )}
                <StatusPill status={u.status} />
              </td>

              <td>
                <div
                  className="row"
                  style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}
                >
                  {u.role === "landlord" && (
                    <>
                      {approvalStatus !== "approved" && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            onChange(u, { landlordApproved: true })
                          }
                        >
                          Approve
                        </button>
                      )}

                      {approvalStatus === "pending" && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => rejectLandlord(u)}
                        >
                          Reject
                        </button>
                      )}
                    </>
                  )}

                  {!landlordMode && u.role !== "admin" && (
                    <button
                      className={`btn btn-sm ${
                        u.status === "active" ? "btn-danger" : "btn-ghost"
                      }`}
                      onClick={() =>
                        onChange(u, {
                          status:
                            u.status === "active" ? "suspended" : "active",
                        })
                      }
                    >
                      {u.status === "active" ? "Suspend" : "Reactivate"}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function AdminUsers({ landlords }: { landlords?: boolean }) {
  const [filter, setFilter] = useState(landlords ? "pending" : "");
  const query = landlords
    ? filter === "pending"
      ? { pending: "true" }
      : { role: "landlord" }
    : { role: filter };
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(
    () => api<{ items: User[] }>(`/admin/users${qs(query)}`),
    [filter, landlords],
  );
  const { error, run } = useAction(reload);
  const tabs = landlords
    ? [
        ["pending", "Awaiting approval"],
        ["all", "All landlords"],
      ]
    : [
        ["", "All"],
        ["student", "Students"],
        ["landlord", "Landlords"],
        ["admin", "Admins"],
      ];
  return (
    <>
      <PageHead
        title={landlords ? "Landlord approvals" : "User accounts"}
        subtitle={
          landlords
            ? "Approve landlords before they can publish listings"
            : "Suspend or reactivate accounts"
        }
      />
      <div className="tabs">
        {tabs.map(([v, l]) => (
          <button
            key={v}
            aria-pressed={filter === v}
            onClick={() => setFilter(v)}
          >
            {l}
          </button>
        ))}
      </div>
      <Alert>{error || loadError}</Alert>
      <div className="card table-wrap">
        {loading ? (
          <Spinner />
        ) : (
          <UserTable
            users={data?.items || []}
            landlordMode={landlords}
            onChange={(u, body) =>
              run(() => api(`/admin/users/${u._id}`, { method: "PATCH", body }))
            }
          />
        )}
      </div>
    </>
  );
}

// Returns false if the admin cancelled the prompt.
const hideListing = async (id: string) => {
  const reason = prompt(
    "Why is this listing being hidden?",
    "Unsafe or misleading listing",
  );
  if (reason === null) return false;
  await api(`/admin/listings/${id}`, {
    method: "PATCH",
    body: { status: "hidden", hiddenReason: reason },
  });
  return true;
};

export function AdminListings() {
  const [status, setStatus] = useState("");
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(
    () => api<{ items: Listing[] }>(`/admin/listings${qs({ status })}`),
    [status],
  );
  const { error, run } = useAction(reload);
  return (
    <>
      <PageHead
        title="Listings"
        subtitle="Hide unsafe listings or restore them"
      />
      <div className="tabs">
        {[
          ["", "All"],
          ["published", "Published"],
          ["hidden", "Hidden"],
          ["draft", "Drafts"],
        ].map(([v, l]) => (
          <button
            key={v}
            aria-pressed={status === v}
            onClick={() => setStatus(v)}
          >
            {l}
          </button>
        ))}
      </div>
      <Alert>{error || loadError}</Alert>
      <div className="card table-wrap">
        {loading ? (
          <Spinner />
        ) : !data?.items.length ? (
          <Empty>No listings.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Room</th>
                <th>Landlord</th>
                <th>Rent</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l._id}>
                  <td>
                    <Link
                      to={`/listings/${l._id}`}
                      style={{ color: "inherit", fontWeight: 600 }}
                    >
                      {l.title}
                    </Link>
                    <div className="muted small">{l.area}</div>
                  </td>
                  <td className="small">
                    {typeof l.landlordId === "object" ? l.landlordId.name : ""}
                  </td>
                  <td>{npr(l.rent)}</td>
                  <td>
                    <StatusPill status={l.status} />
                    {l.hiddenReason && (
                      <div className="muted small">{l.hiddenReason}</div>
                    )}
                  </td>
                  <td>
                    {l.status === "hidden" ? (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          run(() =>
                            api(`/admin/listings/${l._id}`, {
                              method: "PATCH",
                              body: { status: "published" },
                            }),
                          )
                        }
                      >
                        Restore
                      </button>
                    ) : (
                      l.status === "published" && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => run(() => hideListing(l._id))}
                        >
                          Hide
                        </button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export function AdminReports() {
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(() => api<{ items: Report[] }>("/admin/reports"), []);
  const { error, run } = useAction(reload);
  const setStatus = (r: Report, status: Report["status"]) =>
    run(() =>
      api(`/admin/reports/${r._id}`, { method: "PATCH", body: { status } }),
    );
  return (
    <>
      <PageHead title="Reports" subtitle="Listings flagged by students" />
      <Alert>{error || loadError}</Alert>
      <div className="card table-wrap">
        {loading ? (
          <Spinner />
        ) : !data?.items.length ? (
          <Empty>No reports.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Reported</th>
                <th>Listing</th>
                <th>Reason</th>
                <th>By</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r._id}>
                  <td className="small">{fmtDate(r.createdAt)}</td>
                  <td>
                    {r.listingId ? (
                      <>
                        <Link to={`/listings/${r.listingId._id}`}>
                          {r.listingId.title}
                        </Link>{" "}
                        <StatusPill status={r.listingId.status} />
                      </>
                    ) : (
                      <span className="muted">Removed</span>
                    )}
                  </td>
                  <td style={{ maxWidth: 280 }}>{r.reason}</td>
                  <td className="small">{r.reporterId?.name}</td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td>
                    {r.status === "open" && (
                      <div
                        className="row"
                        style={{
                          flexWrap: "nowrap",
                          justifyContent: "flex-end",
                        }}
                      >
                        {r.listingId?.status === "published" && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() =>
                              run(async () => {
                                if (await hideListing(r.listingId!._id))
                                  await api(`/admin/reports/${r._id}`, {
                                    method: "PATCH",
                                    body: { status: "resolved" },
                                  });
                              })
                            }
                          >
                            Hide listing
                          </button>
                        )}
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setStatus(r, "resolved")}
                        >
                          Resolve
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setStatus(r, "dismissed")}
                        >
                          Dismiss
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
    </>
  );
}
