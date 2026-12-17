import { Component, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./ui/theme.css";
import { V2_ROOT } from "./config";
import { createRepository, type Repository } from "./data";
import { RepoProvider } from "./data/hooks";
import { DevPanelProvider } from "./features/dev";
import { QuoteProvider } from "./features/quote";
import { Shell } from "./Shell";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import ProjectPage from "./pages/ProjectPage";
import CompanyPage from "./pages/CompanyPage";
import CityTradePage from "./pages/CityTradePage";
import Pros from "./pages/Pros";
import ProsTry from "./pages/ProsTry";
import ProsStart from "./pages/ProsStart";
import Pricing from "./pages/Pricing";
import ProLayout from "./pro/ProLayout";
import Projects from "./pro/Projects";
import JobEdit from "./pro/JobEdit";
import Boost from "./pro/Boost";
import Boosts from "./pro/Boosts";
import Campaign from "./pro/Campaign";
import Results from "./pro/Results";
import Requests from "./pro/Requests";
import Profile from "./pro/Profile";
import Billing from "./pro/Billing";
import NotFound from "./pages/NotFound";

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="r2"><div className="r2-section"><div className="r2-wrap r2-narrow">
        <h1 className="r2-h1">Something went wrong.</h1>
        <p className="r2-lede" style={{ margin: "12px 0 20px" }}>This preview hit an error. Reloading starts it fresh.</p>
        <a className="r2-btn r2-btn-primary" href={V2_ROOT}>Reload the preview</a>
      </div></div></div>
    );
  }
}

/** Puts the 2.0 tokens on the document so dialogs rendered at the root share them. */
function DocumentTheme() {
  useEffect(() => {
    document.documentElement.classList.add("r2-doc");
    return () => document.documentElement.classList.remove("r2-doc");
  }, []);
  return null;
}

/** REVVIN 2.0 under /v2. Own router, data and styles: nothing from 1.0 is mounted. */
export default function V2Root({ Router = BrowserRouter, repository }: { Router?: typeof BrowserRouter; repository?: Repository }) {
  const [repo] = useState(() => repository ?? createRepository());
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } } }));
  return (
    <Boundary>
      <DocumentTheme />
      <QueryClientProvider client={client}>
        <RepoProvider repository={repo}>
          <Router>
            <DevPanelProvider>
              <QuoteProvider>
                <Routes>
                  <Route path={V2_ROOT} element={<Shell />}>
                    <Route index element={<Home />} />
                    <Route path="explore" element={<Explore />} />
                    <Route path="projects/:slug" element={<ProjectPage />} />
                    <Route path="companies/:slug" element={<CompanyPage />} />
                    <Route path="cities/:city/:trade" element={<CityTradePage />} />
                    <Route path="pros" element={<Pros />} />
                    <Route path="pros/try" element={<ProsTry />} />
                    <Route path="pros/start" element={<ProsStart />} />
                    <Route path="pricing" element={<Pricing />} />
                    <Route path="pro" element={<ProLayout />}>
                      <Route index element={<Projects />} />
                      <Route path="projects/new" element={<JobEdit />} />
                      <Route path="projects/:id" element={<JobEdit />} />
                      <Route path="boost/:projectId" element={<Boost />} />
                      <Route path="boosts" element={<Boosts />} />
                      <Route path="boosts/:orderId" element={<Campaign />} />
                      <Route path="results/:orderId" element={<Results />} />
                      <Route path="requests" element={<Requests />} />
                      <Route path="profile" element={<Profile />} />
                      <Route path="billing" element={<Billing />} />
                      <Route path="*" element={<NotFound />} />
                    </Route>
                    <Route path="*" element={<NotFound />} />
                  </Route>
                  <Route path="*" element={<Navigate to={V2_ROOT} replace />} />
                </Routes>
              </QuoteProvider>
            </DevPanelProvider>
          </Router>
        </RepoProvider>
      </QueryClientProvider>
    </Boundary>
  );
}
