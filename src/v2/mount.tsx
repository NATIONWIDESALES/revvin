import { Component, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import "./v2.css";
import { V2_BASE } from "./config";
import { V2Provider } from "./state";
import { Shell } from "./ui";
import Discover from "./pages/Discover";
import ProjectDetail, { AdLanding } from "./pages/ProjectDetail";
import CompanyProfile from "./pages/CompanyProfile";
import Promote from "./pages/Promote";
import AddJob from "./pages/AddJob";
import CreateProfile from "./pages/CreateProfile";
import Report from "./pages/Report";
import NotFound from "./pages/NotFound";

/** The demo must never be indexed, and must not inherit the v1 page identity. */
export function markDocumentPrivate(doc: Document = document) {
  let robots = doc.querySelector('meta[name="robots"]');
  if (!robots) { robots = doc.createElement("meta"); robots.setAttribute("name", "robots"); doc.head.appendChild(robots); }
  robots.setAttribute("content", "noindex, nofollow, noarchive");
  doc.querySelectorAll('link[rel="canonical"], script[type="application/ld+json"]').forEach((el) => el.remove());
  doc.title = "REVVIN 2.0 demo";
}

function Title() {
  const { pathname } = useLocation();
  useEffect(() => {
    const name = pathname.includes("/companies/your-preview") ? "My page" : pathname.includes("/promote") ? "For businesses" : pathname.includes("/report") ? "Sample report" : "Projects";
    document.title = `${name} | REVVIN 2.0 demo`;
  }, [pathname]);
  return null;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="v2"><div className="v2-wrap v2-section v2-narrow">
        <h1 className="v2-display v2-display-sm">Something went wrong.</h1>
        <p className="v2-lede">This demo hit an error. Reloading starts it fresh.</p>
        <p><a className="v2-btn" href={V2_BASE}>Reload the demo</a></p>
      </div></div>
    );
  }
}

/** Own router and state: no v1 layout, auth, analytics or pixels are mounted. */
export function V2App({ Router = BrowserRouter }: { Router?: typeof BrowserRouter }) {
  return (
    <Boundary>
      <Router>
        <V2Provider>
          <Title />
          <Routes>
            <Route path={V2_BASE} element={<Shell />}>
              <Route index element={<Discover />} />
              <Route path="projects/:slug" element={<ProjectDetail />} />
              <Route path="companies/your-preview/add-job" element={<AddJob />} />
              <Route path="companies/:slug" element={<CompanyProfile />} />
              <Route path="promote" element={<Promote />} />
              <Route path="promote/landing" element={<AdLanding />} />
              <Route path="promote/profile" element={<CreateProfile />} />
              <Route path="report" element={<Report />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </V2Provider>
      </Router>
    </Boundary>
  );
}

export function mountV2(root: HTMLElement) {
  markDocumentPrivate();
  root.replaceChildren();
  createRoot(root).render(<V2App />);
}
