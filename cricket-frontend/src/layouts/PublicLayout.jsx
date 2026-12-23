import { Link, NavLink, Outlet } from "react-router-dom";
import "./PublicLayout.css";

const navigation = [
  { label: "Home", path: "/" },
  { label: "Matches", path: "/matches" },
  { label: "Tournaments", path: "/tournaments" },
  { label: "Teams", path: "/teams" },
  { label: "Players", path: "/players" },
];

function PublicLayout() {
  return (
    <div className="public-layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="public-header">
        <div className="container header-content">
          <Link to="/" className="brand">
            Cricket Management
          </Link>

          <nav className="public-nav" aria-label="Main navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "nav-link--active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content" className="public-main container" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="container footer-content">
          <p>Cricket Management System</p>

          <p>© {new Date().getFullYear()} All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default PublicLayout;
