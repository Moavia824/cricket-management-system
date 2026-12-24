import { Link, NavLink, Outlet } from 'react-router-dom';
import { ClipboardList, ArrowLeft } from 'lucide-react';

import './WorkspaceLayout.css';

function ScorerLayout() {
  return (
    <div className="scorer-layout">
      <a
        href="#scorer-main-content"
        className="skip-link"
      >
        Skip to main content
      </a>

      <header className="scorer-header">
        <div className="container scorer-header-content">
          <Link
            to="/scorer"
            className="workspace-brand"
          >
            <ClipboardList
              size={24}
              aria-hidden="true"
            />

            Cricket Scorer
          </Link>

          <nav
            className="scorer-nav"
            aria-label="Scorer navigation"
          >
            <NavLink
              to="/scorer"
              end
              className={({ isActive }) =>
                `workspace-link ${
                  isActive ? 'workspace-link--active' : ''
                }`
              }
            >
              Dashboard
            </NavLink>

            <NavLink
              to="/scorer/matches"
              className={({ isActive }) =>
                `workspace-link ${
                  isActive ? 'workspace-link--active' : ''
                }`
              }
            >
              Matches
            </NavLink>

            <Link
              to="/"
              className="workspace-link"
            >
              <ArrowLeft
                size={18}
                aria-hidden="true"
              />

              Public Website
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="scorer-main-content"
        className="container scorer-main"
        tabIndex={-1}
      >
        <div className="workspace-development-notice">
          Local development workspace — authentication
          is not enabled.
        </div>

        <Outlet />
      </main>
    </div>
  );
}

export default ScorerLayout;