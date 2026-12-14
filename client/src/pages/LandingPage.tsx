import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  KeyRound,
  Home,
  Users,
  Wallet,
  Menu,
  X,
} from "lucide-react";

import { api } from "../api";
import { useAuth } from "../auth";
import { Logo } from "../components/Layout";
import { Empty, ListingCard, Spinner } from "../components/ui";
import { useAsync } from "../components/ui";
import type { Listing } from "../types";
import ThemeToggle from "../components/ThemeToggle";

type ListingsResponse = {
  items: Listing[];
  total: number;
  page: number;
  pages: number;
};

export default function LandingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  const { data, loading } = useAsync(
    () => api<ListingsResponse>("/listings?limit=6&sort=createdAt"),
    [],
  );

  const featured = data?.items?.slice(0, 6) ?? [];

  const explorePath = user
    ? user.role === "student"
      ? "/browse"
      : user.role === "landlord"
        ? "/dashboard"
        : "/admin"
    : "/register";

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();

    if (user?.role === "student") {
      navigate(`/browse?q=${encodeURIComponent(search)}`);
    } else if (user) {
      navigate("/browse");
    } else {
      navigate("/register");
    }
  };

  return (
    <div className="landing">
      {/* NAVIGATION */}
      <nav className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand">
            <Logo />
            <span>RoomNest</span>
          </Link>

          <div className={`landing-links ${mobileMenu ? "open" : ""}`}>
            <a href="#explore" onClick={() => setMobileMenu(false)}>
              Explore rooms
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenu(false)}>
              How it works
            </a>
            <a href="#landlords" onClick={() => setMobileMenu(false)}>
              For landlords
            </a>
          </div>

          <div className="landing-nav-actions">
            <ThemeToggle />
            {user ? (
              <Link to={explorePath} className="landing-login">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="landing-login">
                  Log in
                </Link>
                <Link to="/register" className="landing-nav-cta">
                  Get started <ArrowUpRight size={16} />
                </Link>
              </>
            )}
          </div>

          <button
            className="landing-menu"
            aria-label="Toggle navigation"
            onClick={() => setMobileMenu((v) => !v)}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="landing-hero">
        <div className="landing-hero-content">
          <div className="landing-eyebrow">
            <span className="landing-eyebrow-dot" />
            FIND YOUR PLACE. START YOUR NEXT CHAPTER.
          </div>

          <h1>
            A place to call
            <br />
            <span>your own.</span>
          </h1>

          <p className="landing-hero-description">
            Discover comfortable rooms, connect with trusted landlords, and find
            a space that feels like home.
          </p>

          <form className="landing-search" onSubmit={handleSearch}>
            <div className="landing-search-field">
              <MapPin size={20} />
              <div>
                <label htmlFor="landing-location">
                  Where do you want to live?
                </label>
                <input
                  id="landing-location"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Try Biratnagar, Kanchanbari..."
                />
              </div>
            </div>

            <button type="submit">
              <Search size={18} />
              Find a room
            </button>
          </form>

          <div className="landing-trust-line">
            <span>
              <CheckCircle2 size={16} /> Verified landlords
            </span>
            <span>
              <CheckCircle2 size={16} /> Transparent pricing
            </span>
          </div>
        </div>

        <div className="landing-hero-visual">
          <div className="landing-hero-image" />
          <div className="landing-image-label">
            <span className="landing-image-icon">
              <Home size={18} />
            </span>
            <div>
              <strong>Find a space that fits.</strong>
              <small>Your next chapter starts here.</small>
            </div>
          </div>
          <div className="landing-image-number">
            <span>01</span> / 03
          </div>
        </div>

        <div className="landing-hero-bottom">
          <span>ROOMNEST · FIND YOUR SPACE</span>
          <span>
            MADE FOR THE WAY YOU LIVE <ArrowRight size={15} />
          </span>
        </div>
      </section>

      {/* INTRO STRIP */}
      <section className="landing-intro">
        <p>MORE THAN FOUR WALLS.</p>
        <h2>
          Find a room.
          <br />
          <span>Find your rhythm.</span>
        </h2>
        <p className="landing-intro-copy">
          Whether you're moving for college, starting a new job, or listing your
          property, RoomNest makes the process simpler.
        </p>
      </section>

      {/* FEATURED LISTINGS */}
      <section className="landing-featured" id="explore">
        <div className="landing-section-heading">
          <div>
            <span className="landing-kicker">A PLACE FOR EVERY CHAPTER</span>
            <h2>Explore available spaces.</h2>
            <p>Take a look at some of the latest properties on RoomNest.</p>
          </div>
          <Link to={explorePath} className="landing-text-link">
            Explore all rooms <ArrowUpRight size={17} />
          </Link>
        </div>

        {loading ? (
          <Spinner />
        ) : featured.length > 0 ? (
          <div className="listing-grid landing-listing-grid">
            {featured.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <Empty>
            No published rooms are available right now. Check back soon.
          </Empty>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section className="landing-how" id="how-it-works">
        <div className="landing-how-heading">
          <span className="landing-kicker">SIMPLE BY DESIGN</span>
          <h2>
            Less searching.
            <br />
            More settling in.
          </h2>
          <p>
            We've made finding and listing a room straightforward, from the
            first search to the final booking.
          </p>
        </div>

        <div className="landing-steps">
          <article>
            <span className="landing-step-number">01</span>
            <div className="landing-step-icon">
              <Search />
            </div>
            <h3>Discover</h3>
            <p>
              Explore available rooms and compare locations, prices, and
              amenities.
            </p>
          </article>
          <article>
            <span className="landing-step-number">02</span>
            <div className="landing-step-icon">
              <Users />
            </div>
            <h3>Connect</h3>
            <p>
              Send booking requests and connect with landlords through the
              platform.
            </p>
          </article>
          <article>
            <span className="landing-step-number">03</span>
            <div className="landing-step-icon">
              <KeyRound />
            </div>
            <h3>Move in</h3>
            <p>
              Follow your booking and payment progress in one convenient place.
            </p>
          </article>
        </div>
      </section>

      {/* LANDLORD SECTION */}
      <section className="landing-landlord" id="landlords">
        <div className="landing-landlord-visual" />
        <div className="landing-landlord-content">
          <span className="landing-kicker">FOR PROPERTY OWNERS</span>
          <h2>
            Your property.
            <br />
            <span>More possibilities.</span>
          </h2>
          <p>
            Reach students looking for a place to stay. Manage your listings,
            receive booking requests, and keep track of your rental activity
            from one dashboard.
          </p>
          <div className="landing-landlord-benefits">
            <span>
              <CheckCircle2 /> Manage property listings
            </span>
            <span>
              <CheckCircle2 /> Handle booking requests
            </span>
            <span>
              <CheckCircle2 /> Track rental activity
            </span>
          </div>
          <Link to="/register" className="landing-dark-cta">
            List your property <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      {/* TRUST */}
      <section className="landing-trust">
        <div>
          <ShieldCheck />
          <h3>Verified accounts</h3>
          <p>Landlord accounts go through an approval process.</p>
        </div>
        <div>
          <Wallet />
          <h3>Clear payments</h3>
          <p>Keep track of booking and payment status.</p>
        </div>
        <div>
          <Home />
          <h3>One platform</h3>
          <p>Listings, bookings, and rental management in one place.</p>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="landing-final">
        <span className="landing-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
        <h2>Ready to find your place?</h2>
        <p>Make your next move a little easier with RoomNest.</p>
        <Link to={explorePath} className="landing-final-cta">
          Get started <ArrowUpRight size={18} />
        </Link>
      </section>

      {/* FOOTER */}
      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <Logo />
          <span>RoomNest</span>
        </Link>
        <p>Find your space. Feel at home.</p>
        <div>
          <Link to="/login">Log in</Link>
          <Link to="/register">Create account</Link>
          <a href="#explore">Explore</a>
        </div>
        <small>
          © {new Date().getFullYear()} RoomNest. All rights reserved.
        </small>
      </footer>
    </div>
  );
}
