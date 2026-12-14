import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, Phone, User as UserIcon } from "lucide-react";
import { api, ApiError } from "../api";
import { homeFor, useAuth } from "../auth";
import { Alert } from "../components/ui";
import { signInWithGoogle, signInWithFacebook } from "../firebase";
import ThemeToggle from "../components/ThemeToggle";

function AuthShell({
  title,
  panelTitle,
  panelText,
  children,
}: {
  title: string;
  panelTitle: string;
  panelText: string;
  children: ReactNode;
}) {
  return (
    <div className="auth-page">
      <div className="auth-top-bar">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark">R</span>
          <span>RoomNest</span>
        </Link>
        <ThemeToggle />
      </div>
      <div className="auth-card">
        <div className="auth-form">
          <Link to="/" className="auth-back-link">
            ← Back to home
          </Link>
          <h1>{title}</h1>
          {children}
        </div>

        <div className="auth-panel">
          <div className="auth-panel-content">
            <span className="auth-panel-kicker">WELCOME TO ROOMNEST</span>
            <h2>{panelTitle}</h2>
            <p>{panelText}</p>
            <div className="auth-panel-decoration">
              <span>FIND YOUR SPACE.</span>
              <span>FEEL AT HOME.</span>
            </div>
          </div>
        </div>
      </div>

      <p className="auth-footer-note">
        © {new Date().getFullYear()} RoomNest. Find your space. Feel at home.
      </p>
    </div>
  );
}

function IconInput({
  icon,
  ...props
}: {
  icon: ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="input-icon">
      {icon}
      <input className="input" aria-label={props.placeholder} {...props} />
    </label>
  );
}

// Reusable password input with show/hide functionality.
function PasswordInput({
  placeholder,
  value,
  onChange,
  required = false,
  minLength,
  autoComplete,
}: {
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="input-icon password-input">
      <Lock size={16} />

      <input
        className="input"
        type={visible ? "text" : "password"}
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
      />

      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </label>
  );
}

function SocialLoginButtons() {
  const { loginWithFirebase } = useAuth();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSocialLogin = async (provider: "google" | "facebook") => {
    setBusy(true);
    setError("");

    try {
      const result =
        provider === "google"
          ? await signInWithGoogle()
          : await signInWithFacebook();

      const user = await loginWithFirebase(result.idToken);

      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Social login failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="social-login">
      <div className="social-divider">
        <span>OR CONTINUE WITH</span>
      </div>

      <button
        type="button"
        className="social-login-btn google-btn"
        disabled={busy}
        onClick={() => handleSocialLogin("google")}
      >
        <img
          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          alt=""
          width="18"
          height="18"
        />
        {busy ? "Please wait..." : "Continue with Google"}
      </button>

      <button
        type="button"
        className="social-login-btn facebook-btn"
        disabled={busy}
        onClick={() => handleSocialLogin("facebook")}
      >
        <span className="facebook-letter">f</span>
        {busy ? "Please wait..." : "Continue with Facebook"}
      </button>

      {error && <Alert>{error}</Alert>}
    </div>
  );
}

// Shared submit handling: busy flag + error message.
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = (fn: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, setError, run };
}

// LOGIN PAGE
export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [notice, setNotice] = useState("");

  const { busy, error, run } = useSubmit();

  const submit = run(async () => {
    setUnverified(false);

    try {
      const user = await login(email, password, rememberMe);
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 403 &&
        /verify/i.test(err.message)
      ) {
        setUnverified(true);
      }

      throw err;
    }
  });

  const resend = async () => {
    const res = await api<{ message: string }>("/auth/resend-verification", {
      method: "POST",
      body: { email },
    });

    setNotice(res.message);
  };

  return (
    <AuthShell
      title="Login"
      panelTitle="Welcome back!"
      panelText="Log in to see your bookings and requests."
    >
      <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <IconInput
          icon={<Mail size={16} />}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />

        <PasswordInput
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />

        <label className="remember-me">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <span>Remember me</span>
        </label>

        <Alert>{error}</Alert>

        {unverified && (
          <button type="button" className="link-btn" onClick={resend}>
            Resend verification email
          </button>
        )}

        <Alert kind="success">{notice}</Alert>

        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Logging in…" : "Login"}
        </button>
      </form>

      <SocialLoginButtons />

      <div className="auth-links">
        <span>
          Don't have an account? <Link to="/register">Sign up</Link>
        </span>

        <Link to="/forgot-password">Forgot password?</Link>
      </div>
    </AuthShell>
  );
}

// REGISTER PAGE
export function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "student" as "student" | "landlord",
  });

  const [done, setDone] = useState("");
  const { busy, error, run } = useSubmit();

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [k]: e.target.value });

  const submit = run(async () => {
    const res = await api<{ message: string }>("/auth/register", {
      method: "POST",
      body: {
        ...form,
        phone: form.phone || undefined,
      },
    });

    setDone(res.message);
  });

  return (
    <AuthShell
      title="Sign up"
      panelTitle="Join RoomNest"
      panelText={
        form.role === "student"
          ? "Find, compare and reserve a room in one place."
          : "List rooms and manage booking requests in one place."
      }
    >
      {done ? (
        <>
          <Alert kind="success">{done}</Alert>

          <Link
            to="/login"
            className="btn btn-primary"
            style={{ alignSelf: "center" }}
          >
            Back to login
          </Link>
        </>
      ) : (
        <form onSubmit={submit} className="stack" style={{ gap: 12 }}>
          <div className="role-switch" role="group" aria-label="Account type">
            {(["student", "landlord"] as const).map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={form.role === r}
                onClick={() => setForm({ ...form, role: r })}
              >
                I'm a {r}
              </button>
            ))}
          </div>

          <IconInput
            icon={<UserIcon size={16} />}
            placeholder="Full name"
            value={form.name}
            onChange={set("name")}
            required
            minLength={2}
            autoComplete="name"
          />

          <IconInput
            icon={<Mail size={16} />}
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={set("email")}
            required
            autoComplete="email"
          />

          <IconInput
            icon={<Phone size={16} />}
            type="tel"
            placeholder="Phone (optional)"
            value={form.phone}
            onChange={set("phone")}
            autoComplete="tel"
          />

          <PasswordInput
            placeholder="Password (min 8 characters)"
            value={form.password}
            onChange={set("password")}
            required
            minLength={8}
            autoComplete="new-password"
          />

          {form.role === "landlord" && (
            <p className="muted small">
              Landlord accounts are approved by an admin before listings can be
              published.
            </p>
          )}

          <Alert>{error}</Alert>

          <button
            className="btn btn-primary"
            disabled={busy}
            style={{ justifySelf: "center" }}
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
      )}
      {!done && <SocialLoginButtons />}
      <div className="auth-links">
        <span>
          Already have an account? <Link to="/login">Log in</Link>
        </span>
      </div>
    </AuthShell>
  );
}

// FORGOT PASSWORD PAGE
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState("");

  const { busy, error, run } = useSubmit();

  const submit = run(async () => {
    setDone(
      (
        await api<{ message: string }>("/auth/forgot-password", {
          method: "POST",
          body: { email },
        })
      ).message,
    );
  });

  return (
    <AuthShell
      title="Reset password"
      panelTitle="Forgot it?"
      panelText="We'll email you a link to choose a new password."
    >
      <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <IconInput
          icon={<Mail size={16} />}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <Alert>{error}</Alert>
        <Alert kind="success">{done}</Alert>

        <button
          className="btn btn-primary"
          disabled={busy}
          style={{ justifySelf: "center" }}
        >
          Send reset link
        </button>
      </form>

      <div className="auth-links">
        <Link to="/login">Back to login</Link>
      </div>
    </AuthShell>
  );
}

// RESET PASSWORD PAGE
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const { busy, error, setError, run } = useSubmit();

  const submit = run(async () => {
    if (password !== confirm) {
      return setError("Passwords do not match");
    }

    await api("/auth/reset-password", {
      method: "POST",
      body: {
        token: params.get("token") || "",
        newPassword: password,
      },
    });

    navigate("/login", { replace: true });
  });

  return (
    <AuthShell
      title="New password"
      panelTitle="Almost there"
      panelText="Choose a new password for your account."
    >
      <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <PasswordInput
          placeholder="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />

        <PasswordInput
          placeholder="Confirm password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />

        <Alert>{error}</Alert>

        <button
          className="btn btn-primary"
          disabled={busy}
          style={{ justifySelf: "center" }}
        >
          Update password
        </button>
      </form>
    </AuthShell>
  );
}

// VERIFY EMAIL PAGE
export function VerifyEmailPage() {
  const [params] = useSearchParams();

  const [state, setState] = useState<{
    kind: "info" | "success" | "error";
    msg: string;
  }>({
    kind: "info",
    msg: "Verifying your email…",
  });

  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;

    sent.current = true;

    api<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: {
        token: params.get("token") || "",
      },
    })
      .then((r) => setState({ kind: "success", msg: r.message }))
      .catch((e: Error) => setState({ kind: "error", msg: e.message }));
  }, [params]);

  return (
    <AuthShell
      title="Email verification"
      panelTitle="RoomNest"
      panelText="Find a place. Compare options. Reserve a room."
    >
      <Alert kind={state.kind}>{state.msg}</Alert>

      <Link
        to="/login"
        className="btn btn-primary"
        style={{ alignSelf: "center" }}
      >
        Go to login
      </Link>
    </AuthShell>
  );
}
