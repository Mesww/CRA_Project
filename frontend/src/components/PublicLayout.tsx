import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import "../public.css";

export function PublicLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) return;
    requestAnimationFrame(() =>
      document.getElementById(location.hash.slice(1))?.scrollIntoView(),
    );
  }, [location.pathname, location.hash]);
  return (
    <div className="unora-page">
      <header className="unora-nav">
        <Link to="/condos" className="unora-wordmark" aria-label="UNORA home">
          UNORA<span>•</span>
        </Link>
        <button
          className="unora-menu-toggle"
          aria-label={
            menuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
        </button>

        <nav
          className={menuOpen ? "unora-links is-open" : "unora-links"}
          aria-label="Main navigation"
        >
          <Link
            className="unora-nav-cta"
            to="/condos#condo-list"
            onClick={() => setMenuOpen(false)}
          >
            Find Your Space <span aria-hidden="true">↗</span>
          </Link>
          <Link
            to="/condos#about"
            onClick={() => setMenuOpen(false)}
          >
            About 
          </Link>
          
        </nav>

        <Link className="unora-staff-link" to="/staff/login">
          Staff
        </Link>
      </header>
      {children}
      <footer>
        <Link to="/condos" className="unora-wordmark">
          UNORA<span>•</span>
        </Link>
        <span>Your Place, Your Pace.</span>
        <span>Condo rental agent</span>
      </footer>
    </div>
  );
}
