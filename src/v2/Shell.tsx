import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { DevPanel, useDevLog, useDevPanel } from "./features/dev";
import { paths } from "./lib/paths";
import { useAccount } from "./data/hooks";

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => { try { window.scrollTo(0, 0); } catch { /* not available outside a browser */ } }, [pathname]);
  return null;
}

const DEFAULT_DESCRIPTION = "See finished patios, roofs, fences and kitchens near you, and ask the company that did the work for a quote. Your request goes to that company only.";

function setMeta(attr: "name" | "property", key: string, content: string | undefined) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute("content", content);
}

/** Title, description and share tags for the page. image is a site path, such as a project's main photo. */
export function usePageTitle(title: string | undefined, description: string = DEFAULT_DESCRIPTION, image?: string) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} | REVVIN preview`;
    const picture = image ? new URL(image, window.location.origin).href : undefined;
    document.title = full;
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:image", picture);
    setMeta("name", "twitter:card", picture ? "summary_large_image" : "summary");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", picture);
  }, [title, description, image]);
}

/** Structured data for the page, removed again when the page is left. */
export function JsonLd({ data }: { data: Record<string, unknown> | null }) {
  const text = data ? JSON.stringify(data) : "";
  useEffect(() => {
    if (!text) return;
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.dataset.r2 = "1";
    el.textContent = text;
    document.head.appendChild(el);
    return () => el.remove();
  }, [text]);
  return null;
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
            <Link to={paths.howItWorks()}>How REVVIN works</Link>
            <Link to={paths.legal("refunds")}>Refund policy</Link>
            <Link to={paths.legal("promotion-agreement")}>Promotion agreement</Link>
            <Link to={paths.legal("photo-consent")}>Photo and job consent</Link>
            <Link to={paths.admin()}>Admin</Link>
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
