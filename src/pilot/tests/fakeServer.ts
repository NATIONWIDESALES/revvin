import { ServerError, type OwnerBusiness, type OwnerProject, type PilotServer, type ProjectFields, type PublicProject, type InboxRequest, type PromotionReview, type OrderView, type ResultsView, type PilotReport } from "@/pilot/data/server";

/** A small in-memory stand-in for page tests. Anything it does not cover fails loudly, like the real one. */
export function fakeServer(opts: { failSaves?: boolean; publicProjects?: PublicProject[]; inbox?: InboxRequest[]; review?: PromotionReview; order?: OrderView; results?: ResultsView; report?: PilotReport; liveReport?: PilotReport } = {}) {
  const state = { businessName: "", projects: [] as { id: string; fields: ProjectFields }[], requests: [] as Record<string, unknown>[], calls: [] as string[], visits: 0, pays: 0, events: [] as string[], reportActs: [] as string[], orders: [] as Record<string, unknown>[] };
  const project = (p: { id: string; fields: ProjectFields }): OwnerProject => ({
    id: p.id, slug: `p-${p.id}`, status: "private", publish_free: false, public_version_id: null, paid_ok: false, review_link: null, permissions: [], promotion: null, takedown: null,
    latest: { version_id: `v-${p.id}`, version_no: 1, trade: p.fields.trade, metro: p.fields.metro, area_label: p.fields.area_label, postal_code: null, project_type: p.fields.project_type, problem: p.fields.problem, work: p.fields.work,
      kept: p.fields.kept, duration_days: null, completed_month: null, materials: p.fields.materials, screening: "not_submitted", screening_note: null, attested: false, assets: [{ id: "a1", kind: "after", width: 1200, height: 800 }] },
  });
  const impl: Partial<PilotServer> = {
    async createBusiness(name) { state.businessName = name; return { token: "tok", business: { id: "b1", slug: "test-roofing", name } }; },
    async saveProject(_t, projectId, fields) {
      if (opts.failSaves) throw new ServerError("pilot_save_failed");
      const id = projectId ?? `proj${state.projects.length + 1}`;
      state.projects = [{ id, fields }, ...state.projects.filter((p) => p.id !== id)];
      return { project_id: id, slug: `p-${id}`, version_id: `v-${id}`, version_no: 1, changed: true };
    },
    async myBusiness(): Promise<OwnerBusiness> { return { id: "b1", slug: "test-roofing", name: state.businessName, trade: "roofing", metro: "greater-phoenix", service_areas: [], identity_status: "unverified", fixture: false, projects: state.projects.map(project) }; },
    async myAsset() { return "AAAA"; },
    async publicList() { return opts.publicProjects ?? []; },
    async publicProject(slug) { return (opts.publicProjects ?? []).find((p) => p.slug === slug) ?? null; },
    async publicAsset() { return null; },
    async publicBusiness() { return null; },
    async inbox() { return opts.inbox ?? []; },
    async sponsoredVisit() { state.visits += 1; },
    async promotionReview() { if (!opts.review) throw new ServerError("pilot_forbidden"); return opts.review; },
    async orderStart(_t, _p, key, confirm, offer) { state.orders.push({ key, confirm, offer: offer.id, total: offer.total_cents }); return { order_id: "11111111-1111-4111-8111-111111111111", repeat: false }; },
    async orderView() { if (!opts.order) throw new ServerError("pilot_forbidden"); return opts.order; },
    async checkoutPay() { state.pays += 1; return { result: "submitted" as const }; },
    async simAct() { return { result: "ok" }; },
    async eventRecord(_v, audience, name, source, _slug, reason) { state.events.push([audience, name, source ?? "", reason ?? ""].join(":")); },
    async acquisitionLink() { return { source: "organic" }; },
    async results() { if (!opts.results) throw new ServerError("pilot_forbidden"); return opts.results; },
    async report(_t, scope) { const r = scope === "live" ? opts.liveReport : opts.report; if (!r) throw new ServerError("pilot_forbidden"); return r; },
    async reportAct(_t, action, _id, value) { state.reportActs.push(`${action}:${value ?? ""}`); return { result: "ok" }; },
    async myOrders() { return []; },
    async submitRequest(input) {
      if (opts.failSaves) throw new ServerError("pilot_save_failed");
      state.requests.push({ ...input });
      return { reference: "RV-TEST0001", repeat: false };
    },
  };
  const server = new Proxy(impl as PilotServer, { get: (t, k: string) => { state.calls.push(k); return (t as never)[k] ?? (async () => { throw new ServerError("network"); }); } });
  return Object.assign(server, { state });
}
