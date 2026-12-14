import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "./auth";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import type { Role } from "./types";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "./pages/AuthPages";
import Browse from "./pages/Browse";
import ListingDetail from "./pages/ListingDetail";
import StudentBookings from "./pages/StudentBookings";
import { MockCheckout, PaymentCallback } from "./pages/PaymentPages";
import {
  LandlordDashboard,
  LandlordRequests,
  MyListings,
} from "./pages/Landlord";
import ListingForm from "./pages/ListingForm";
import {
  AdminListings,
  AdminOverview,
  AdminReports,
  AdminUsers,
} from "./pages/Admin";
import Profile from "./pages/Profile";
import LandingPage from "./pages/LandingPage";

function RequireAuth({
  roles,
  children,
}: {
  roles?: Role[];
  children: ReactNode;
}) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role))
    return <Navigate to={homeFor(user)} replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner />;
  return user ? <Navigate to={homeFor(user)} replace /> : <>{children}</>;
}

export default function App() {
  const only = (roles: Role[], el: ReactNode) => (
    <RequireAuth roles={roles}>{el}</RequireAuth>
  );
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route
        path="/payment/callback"
        element={only(["student"], <PaymentCallback />)}
      />
      <Route
        path="/payment/mock"
        element={only(["student"], <MockCheckout />)}
      />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/browse" element={<Browse />} />
        <Route path="/listings/:id" element={<ListingDetail />} />
        <Route path="/profile" element={<Profile />} />
        <Route
          path="/bookings"
          element={only(["student"], <StudentBookings />)}
        />
        <Route
          path="/dashboard"
          element={only(["landlord"], <LandlordDashboard />)}
        />
        <Route
          path="/my-listings"
          element={only(["landlord"], <MyListings />)}
        />
        <Route
          path="/my-listings/new"
          element={only(["landlord"], <ListingForm />)}
        />
        <Route
          path="/my-listings/:id/edit"
          element={only(["landlord"], <ListingForm />)}
        />
        <Route
          path="/requests"
          element={only(["landlord"], <LandlordRequests />)}
        />
        <Route path="/admin" element={only(["admin"], <AdminOverview />)} />
        <Route
          path="/admin/landlords"
          element={only(["admin"], <AdminUsers landlords />)}
        />
        <Route path="/admin/users" element={only(["admin"], <AdminUsers />)} />
        <Route
          path="/admin/listings"
          element={only(["admin"], <AdminListings />)}
        />
        <Route
          path="/admin/reports"
          element={only(["admin"], <AdminReports />)}
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
