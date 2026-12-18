import { Component, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./pilot.css";
import "./desk/desk.css";
import { PILOT_ROOT } from "./config";
import { RepoProvider, ServerProvider } from "./data/hooks";
import { createBrowserServer, type PilotServer } from "./data/server";
import { createBrowserRepository, type PilotRepository } from "./data/repository";
import { Shell } from "./ui";
import Home from "./pages/Home";
import Homeowners from "./pages/Homeowners";
import Pricing from "./pages/Pricing";
import Tools from "./pages/Tools";
import Start from "./pages/Start";
import SitePage, { CustomerQuote, SiteFrame } from "./pages/Site";
import { createDeskStore, DeskProvider } from "./desk/store";
import { CalendarPage, Customers, DeskShell, Estimates, Invoices, PromotionPage, Requests, Today, WebsitePage } from "./desk/Workspace";
import { JobNew, JobPage, Promote } from "./desk/JobPage";
import type { KeyValueStore } from "./data/repository";
import Work from "./pages/Work";
import WorkDetail from "./pages/WorkDetail";
import Pros from "./pages/Pros";
import RoofersPhoenix from "./pages/RoofersPhoenix";
import ProjectNew, { SampleProject } from "./pages/ProjectNew";
import Claim from "./pages/Claim";
import Review from "./pages/Review";
import MyPage, { MyProject } from "./pages/MyPage";
import Approve, { Withdraw } from "./pages/Approve";
import Business from "./pages/Business";
import Inbox from "./pages/Inbox";
import Tester from "./pages/Tester";
import Order, { Checkout } from "./pages/Order";
import Ops from "./pages/Ops";
import PromoTest from "./pages/PromoTest";
import Results from "./pages/Results";
import Report from "./pages/Report";
import Guide from "./pages/Guide";
import NotFound from "./pages/NotFound";

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="pl"><div className="pl-section"><div className="pl-wrap pl-narrow pl-stack">
        <h1 className="pl-h1">Something went wrong.</h1>
        <p className="pl-lede">The pilot hit an error. Reloading starts it fresh. Your saved test entries are kept.</p>
        <a className="pl-btn pl-btn-primary" href={PILOT_ROOT}>Reload the pilot</a>
      </div></div></div>
    );
  }
}

function DocumentTheme() {
  useEffect(() => {
    document.documentElement.classList.add("pl-doc");
    return () => document.documentElement.classList.remove("pl-doc");
  }, []);
  return null;
}

/** The private pilot under /pilot. Own router, data and styles: nothing from 1.0 or the /v2 app is mounted. */
export default function PilotRoot({ Router = BrowserRouter, repository, server, deskStore }: { Router?: typeof BrowserRouter; repository?: PilotRepository; server?: PilotServer; deskStore?: KeyValueStore }) {
  const [repo] = useState(() => repository ?? createBrowserRepository());
  const [srv] = useState(() => server ?? createBrowserServer());
  const [desk] = useState(() => deskStore ?? createDeskStore());
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } } }));
  return (
    <Boundary>
      <DocumentTheme />
      <QueryClientProvider client={client}>
        <RepoProvider repository={repo}><ServerProvider server={srv}><DeskProvider store={desk}>
          <Router>
            <Routes>
              {/* The business app demo: customer-facing pages and the workspace each have their own frame. */}
              <Route path={`${PILOT_ROOT}/site/:ws`} element={<SiteFrame />}>
                <Route index element={<SitePage />} />
                <Route path="estimate/:id" element={<CustomerQuote />} />
              </Route>
              <Route path={`${PILOT_ROOT}/app/:ws`} element={<DeskShell />}>
                <Route index element={<Today />} />
                <Route path="requests" element={<Requests />} />
                <Route path="customers" element={<Customers />} />
                <Route path="estimates" element={<Estimates />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="invoices" element={<Invoices />} />
                <Route path="website" element={<WebsitePage />} />
                <Route path="promotion" element={<PromotionPage />} />
                <Route path="jobs/new" element={<JobNew />} />
                <Route path="jobs/:id" element={<JobPage />} />
                <Route path="jobs/:id/promote" element={<Promote />} />
              </Route>
              <Route path={PILOT_ROOT} element={<Shell />}>
                <Route index element={<Home />} />
                <Route path="homeowners" element={<Homeowners />} />
                <Route path="pricing" element={<Pricing />} />
                <Route path="tools" element={<Tools />} />
                <Route path="start" element={<Start />} />
                <Route path="work" element={<Work />} />
                <Route path="work/:slug" element={<WorkDetail />} />
                <Route path="pros" element={<Pros />} />
                <Route path="roofers/phoenix" element={<RoofersPhoenix />} />
                <Route path="projects/new" element={<ProjectNew />} />
                <Route path="projects/sample" element={<SampleProject />} />
                <Route path="claim" element={<Claim />} />
                <Route path="review" element={<Review />} />
                <Route path="my-page" element={<MyPage />} />
                <Route path="my-page/:id" element={<MyProject />} />
                <Route path="inbox" element={<Inbox />} />
                <Route path="business/:slug" element={<Business />} />
                <Route path="approve" element={<Approve />} />
                <Route path="withdraw" element={<Withdraw />} />
                <Route path="tester" element={<Tester />} />
                <Route path="tester/promotion" element={<PromoTest />} />
                <Route path="ops" element={<Ops />} />
                <Route path="checkout/:id" element={<Checkout />} />
                <Route path="orders/:id" element={<Order />} />
                <Route path="results/:order" element={<Results />} />
                <Route path="report" element={<Report />} />
                <Route path="guide" element={<Guide />} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="*" element={<div className="pl"><NotFound /></div>} />
            </Routes>
          </Router>
        </DeskProvider></ServerProvider></RepoProvider>
      </QueryClientProvider>
    </Boundary>
  );
}
