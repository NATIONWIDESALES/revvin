import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { DevPanel, useDevLog, useDevPanel } from "./features/dev";
import { paths } from "./lib/paths";
import { useAccount } from "./data/hooks";

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function usePageTitle(title: string | undefined) {
  useEffect(() => { if (title) document.title = `${title} | REVVIN preview`; }, [title]);
}

export function Shell() {
  const dev = useDevPanel();
  const { notifications } = useDevLog();
  const { data: account } = useAccount();
  return (
    <div className="r2">
      <ScrollReset />
      <a className="r2-skip" href="#r2-main">Skip to content</a>
      <p className="r2-preview-bar"><span className="r2-wrap" style={{ display: "block" }}>Preview build. Every company, project, photo and number here is a sample.</span></p>
      <header className="r2-header">
        <div className="r2-wrap r2-header-in">
          <Link to={paths.home()} className="r2-wordmark" aria-label="REVVIN home">REVVIN</Link>
          <nav className="r2-nav" aria-label="Main">
            <NavLink to={paths.explore()}>Explore<span className="r2-wide">&nbsp;projects</span></NavLink>
            {account ? <NavLink to={paths.pro()}>My business</NavLink> : <NavLink to={paths.pros()}>For contractors</NavLink>}
          </nav>
        </div>
      </header>
      <main id="r2-main" tabIndex={-1}><Outlet /></main>
      <footer className="r2-footer">
        <div className="r2-wrap r2-footer-in">
          <div>
            <p className="r2-wordmark" style={{ minHeight: 0, fontSize: 16 }}>REVVIN</p>
            <p style={{ marginTop: 8, maxWidth: "60ch" }}>See who did the work. A quote request goes to the one company you choose. It is never shared and never resold.</p>
          </div>
          <div className="r2-footer-links">
            <Link to={paths.explore()}>Explore projects</Link>
            <Link to={paths.pros()}>For contractors</Link>
            <Link to={paths.pricing()}>Pricing</Link>
            {account && <Link to={paths.pro()}>My business</Link>}
            <button type="button" onClick={() => dev.setOpen(!dev.open)} aria-expanded={dev.open}>Dev panel{notifications.length ? ` (${notifications.length})` : ""}</button>
          </div>
          <p>This is an unpublished preview of REVVIN 2.0. The companies are invented, the photos were generated as samples, and nothing is sent, charged or advertised.</p>
        </div>
      </footer>
      <DevPanel />
    </div>
  );
}
