import { Link, NavLink, Outlet } from "react-router-dom";

import {
  LayoutDashboard,
  Trophy,
  Shield,
  Users,
  CalendarDays,
  ArrowLeft,
} from "lucide-react";

import "./WorkspaceLayout.css";

const navigation = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard },
  { label: "Tournaments", path: "/admin/tournaments", icon: Trophy },
  { label: "Teams", path: "/admin/teams", icon: Shield },
  { label: "Players", path: "/admin/players", icon: Users },
  { label: "Matches", path: "/admin/matches", icon: CalendarDays },
];

function AdminLayout() {
  return (
    <div className="admin-layout">
      <a href="#admin-main-content" className="skip-link">
        Skip to main content
      </a>
      <aside className="admin-sidebar">
        <Link to="/admin" className="workspace-brand">
          Cricket Admin
        </Link>

        <nav className="admin-nav" aria-label="Admin navigation">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/admin"}
              className={({ isActive }) =>
                `workspace-link ${isActive ? "workspace-link--active" : ""}`
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <Link to="/" className="workspace-link back-link">
          <ArrowLeft size={18} aria-hidden="true" />
          Public Website
        </Link>
      </aside>

      <main id="admin-main-content" className="admin-main" tabIndex={-1}>
        <div className="workspace-development-notice">
          Local development workspace — authentication is not enabled.
        </div>

        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
