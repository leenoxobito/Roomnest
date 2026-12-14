import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Flag,
  Home,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Search,
  ShieldCheck,
  User as UserIcon,
  Users,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import type { Notification, Role } from "../types";
import { timeAgo } from "./ui";
import ThemeToggle from "./ThemeToggle";

type NavItem = { to: string; label: string; icon: ReactNode } | "gap";
const NAV: Record<Role, NavItem[]> = {
  student: [
    { to: "/browse", label: "Browse", icon: <Search size={18} /> },
    { to: "/bookings", label: "My bookings", icon: <CalendarDays size={18} /> },
    "gap",
    { to: "/profile", label: "Profile", icon: <UserIcon size={18} /> },
  ],
  landlord: [
    { to: "/dashboard", label: "Dashboard", icon: <LayoutGrid size={18} /> },
    { to: "/my-listings", label: "My listings", icon: <Home size={18} /> },
    { to: "/requests", label: "Bookings", icon: <CalendarDays size={18} /> },
    "gap",
    { to: "/profile", label: "Profile", icon: <UserIcon size={18} /> },
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: <LayoutDashboard size={18} /> },
    {
      to: "/admin/landlords",
      label: "Landlords",
      icon: <ShieldCheck size={18} />,
    },
    {
      to: "/admin/listings",
      label: "Listings",
      icon: <ClipboardList size={18} />,
    },
    { to: "/admin/reports", label: "Reports", icon: <Flag size={18} /> },
    { to: "/admin/users", label: "Users", icon: <Users size={18} /> },
    "gap",
    { to: "/profile", label: "Profile", icon: <UserIcon size={18} /> },
  ],
};

export const Logo = () => (
  <span className="brand-logo">
    <Home size={20} strokeWidth={2.4} />
  </span>
);

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <Logo /> RoomNest
        </Link>
        <nav style={{ display: "contents" }}>
          {NAV[user.role].map((item, i) =>
            item === "gap" ? (
              <div key={i} className="nav-gap" />
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/admin"}
                className="nav-link"
              >
                {item.icon} {item.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="user-chip">
          <span className="avatar">{user.name[0]?.toUpperCase()}</span>
          <div className="who">
            <b>{user.name}</b>
            <small>{user.role}</small>
          </div>
          <button
            title="Log out"
            aria-label="Log out"
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

function AccentToggle() {
  const [accent, setAccent] = useState(() => {
    try {
      return localStorage.getItem("rn-accent") || "red";
    } catch {
      return "red";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem("rn-accent", accent);
    } catch {
      /* storage unavailable */
    }
  }, [accent]);
  return (
    <div className="accent-toggle" role="group" aria-label="Accent colour">
      {["red", "teal"].map((a) => (
        <button
          key={a}
          aria-pressed={accent === a}
          onClick={() => setAccent(a)}
        >
          {a === "red" ? "Red" : "Teal"}
        </button>
      ))}
    </div>
  );
}

// No live push in this release: the bell polls every 30 seconds.
function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: Notification[]; unread: number }>({
    items: [],
    unread: 0,
  });
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const load = () =>
    api<typeof data>("/notifications")
      .then(setData)
      .catch(() => {});
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const close = (e: MouseEvent) =>
      ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const openItem = async (n: Notification) => {
    if (!n.isRead)
      await api(`/notifications/${n._id}/read`, { method: "POST" }).catch(
        () => {},
      );
    setOpen(false);
    load();
    if (n.link) navigate(n.link);
  };

  return (
    <div className="notif-wrap" ref={ref}>
      <button
        className="icon-btn"
        aria-label={`Notifications (${data.unread} unread)`}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={19} />
        {data.unread > 0 && <span className="badge-dot">{data.unread}</span>}
      </button>
      {open && (
        <div className="notif-menu">
          <header>
            <b>Notifications</b>
            {data.unread > 0 && (
              <button
                className="link-btn"
                onClick={() =>
                  api("/notifications/read-all", { method: "POST" }).then(load)
                }
              >
                Mark all read
              </button>
            )}
          </header>
          {data.items.length === 0 && (
            <p className="empty-state">You're all caught up.</p>
          )}
          {data.items.map((n) => (
            <button
              key={n._id}
              className={`notif-item ${n.isRead ? "" : "unread"}`}
              onClick={() => openItem(n)}
            >
              {n.message}
              <small>{timeAgo(n.createdAt)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PageHead({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="head-actions">
        {children}
        <ThemeToggle />
        <NotificationBell />
      </div>
    </header>
  );
}
