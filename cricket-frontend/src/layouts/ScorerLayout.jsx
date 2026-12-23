import { Link, NavLink, Outlet } from 'react-router-dom';
import { ClipboardList, ArrowLeft } from 'lucide-react';

import './WorkspaceLayout.css';

function ScorerLayout() {
  return (
    <div className="scorer-layout">
      <header className="scorer-header">
        <div className="container scorer-header-content">
          <Link to="/scorer" className="workspace-brand">
            <ClipboardList size={24} aria-hidden="true" />
            Cricket Scorer
          </Link>

          <nav className="scorer-nav" aria-label="Scorer navigation">
            <NavLink
              to="/scorer"
              end
              className={({ isActive }) =>
                `workspace-link ${isActive ? 'workspace-link--active' : ''}`
              }
            >
              Dashboard
            </NavLink>

            <NavLink
              to="/scorer/matches"
              className={({ isActive }) =>
                `workspace-link ${isActive ? 'workspace-link--active' : ''}`
              }
            >
              Matches
            </NavLink>

            <Link to="/" className="workspace-link">
              <ArrowLeft size={18} aria-hidden="true" />
              Public Website
            </Link>
          </nav>
        </div>
      </header>

      <main className="container scorer-main">
        <Outlet />
      </main>
    </div>
  );
}

export default ScorerLayout;