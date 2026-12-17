/**
 * The fictional example, taken through the same server rules as the real screens.
 * Tester only: the payment processor, the ad provider and the clock are simulated. No money moves and no ad runs.
 */
import { TILE_SAMPLE } from "./catalog";
import { blobFromAsset, processPhoto } from "./photo";
import type { OrderView, OwnerProject, PilotServer } from "./server";
import { FIXTURES } from "./session";

const T = FIXTURES.tester, OP = FIXTURES.operator, OWNER = FIXTURES.owners[0];
const lastMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export async function buildExample(server: PilotServer): Promise<string> {
  const file = await blobFromAsset(TILE_SAMPLE.hero.src);
  const derivative = await processPhoto(new File([file], "sample.jpg", { type: file.type || "image/jpeg" }));
  const saved = await server.saveProject(OWNER.token, null, {
    trade: "roofing", metro: "greater-phoenix", area_label: "North Phoenix", postal_code: "85032", project_type: "Tile roof underlayment replacement (fictional example)",
    problem: "Rain got in under the original clay tiles.", work: "We lifted the original clay tiles, replaced the worn underlayment and reset the same tiles.", kept: "The original clay tiles.",
    duration_days: "3", completed_month: lastMonth(), materials: "",
  }, [{ kind: "after", derivative, original: derivative }]);
  await server.attest(OWNER.token, saved.version_id, { authority: true, photo_rights: true, street_numbers: "not_visible", faces: "not_visible", plates: "not_visible", personal_info: "not_visible" });
  await server.testerAct(T, "screen", saved.version_id, "cleared_test");
  const link = await server.createReviewLink(OWNER.token, saved.version_id, 72);
  const opened = await server.reviewOpen(link.token);
  await server.reviewDecide(link.token, { name: "Pat Example (fictional)", assetIds: (opened.images ?? []).map((i) => i.id), free: true, paid: true, locationLabel: "North Phoenix", rightsSource: "contractor_took_photos_with_my_permission", confirm: true });
  await server.setPublish(OWNER.token, saved.project_id, true);
  return saved.project_id;
}

/** Does the next step of the clean path, as whoever would normally do it. */
export async function advance(server: PilotServer, project: Pick<OwnerProject, "id" | "slug">, o: OrderView | null): Promise<unknown> {
  if (!o || o.state === "reconciled") {
    const review = await server.promotionReview(OWNER.token, project.id);
    return server.orderStart(OWNER.token, project.id, crypto.randomUUID(), true, review.offer);
  }
  switch (o.state) {
    case "payment_pending": return o.payment?.status === "processing" ? server.simAct(T, "deliver_webhooks", o.id, null) : server.checkoutPay(OWNER.token, o.id);
    case "eligible": await server.orderRetry(OWNER.token, o.id, crypto.randomUUID(), true); return server.checkoutPay(OWNER.token, o.id);
    case "paid": return server.opsAct(OP, "launch", o.id, null);
    case "in_review": return server.simAct(T, "review_approve", o.id, null);
    case "scheduled": return server.simAct(T, "start_delivery", o.id, null);
    case "delivering":
      if ((o.campaign?.landing_visits ?? 0) === 0) return server.sponsoredVisit(project.slug);
      await server.simAct(T, "advance", o.id, "168");
      return server.simAct(T, "report", o.id, "31000:fresh");
    case "pause_requested": {
      const r = await server.simAct(T, "ack", o.id, null);
      if (r.result === "ok") await server.simAct(T, "report", o.id, `${o.campaign?.spend_cents ?? 0}:fresh`).catch(() => undefined);
      return r;
    }
    case "paused": await server.simAct(T, "report", o.id, `${o.campaign?.spend_cents ?? 0}:fresh`); return server.opsAct(OP, "resume", o.id, null);
    default: {
      const r = o.refunds.find((x) => x.status !== "settled");
      if (r) return r.status === "due" ? server.opsAct(OP, "refund_submit", r.id, null) : server.simAct(T, "settle_refund", r.id, null);
      if (o.refunds.length === 0 && (o.payment?.charges ?? 0) > 0) {
        if (o.campaign) await server.simAct(T, "report", o.id, `${o.campaign.spend_cents}:fresh`);
        const c = await server.opsAct(OP, "refund_compute", o.id, null);
        if (c.result === "due") return c;
      }
      return server.opsAct(OP, "reconcile", o.id, null);
    }
  }
}

export interface SampleRun { projectId: string; slug: string; orderId: string; reference: string }
/**
 * One tap: starts from empty test data, builds the fictional job, has it approved, pays in the simulator, runs the simulated ad for
 * seven days, sends one fictional homeowner request from the sponsored page, records it as valid with an estimate, and closes the order.
 */
export async function runSamplePath(server: PilotServer, onStep: (label: string) => void = () => undefined): Promise<SampleRun> {
  onStep("Clearing earlier test data");
  await server.simAct(T, "reset_orders", null, null);
  await server.testerAct(T, "reset", null, null);
  await server.reportSim(T, "reset_reports", null, null);
  await server.reportSim(T, "acq_source", OWNER.business.id, "paid");
  onStep("Saving and approving the fictional job");
  const projectId = await buildExample(server);
  const project = (await server.myBusiness(OWNER.token)).projects.find((p) => p.id === projectId)!;
  let orderId = "", reference = "";
  for (let i = 0; i < 30; i++) {
    const o = orderId ? await server.orderView(OWNER.token, orderId) : null;
    if (o?.state === "reconciled") break;
    if (o?.state === "delivering" && !reference) {
      onStep("A homeowner opens the sponsored page and sends a request");
      await server.sponsoredVisit(project.slug);
      reference = (await server.submitRequest({ slug: project.slug, source: "sponsored", name: "Sam Sample (fictional)", postal: "85032", work: "A tile roof of about the same size with worn underlayment.",
        timeframe: "within_month", method: "email", value: "sam.sample@example.com", authorized: true, key: crypto.randomUUID(), trap: "" })).reference;
      await server.reportSim(T, "impressions", o.id, "4200");
      continue;
    }
    onStep(o ? `Order: ${o.state.replace(/_/g, " ")}` : "Starting checkout");
    const r = await advance(server, project, o) as { order_id?: string } | undefined;
    if (!orderId && r?.order_id) orderId = r.order_id;
  }
  onStep("Recording the outcome");
  const request = (await server.inbox(OWNER.token)).find((x) => x.reference === reference);
  if (!request) throw new Error("sample_request_missing");
  await server.requestQualify(OWNER.token, request.id, { reachable: true, decisionMaker: true, serviceMatch: true, existingOpen: false, twoWay: true });
  await server.requestUpdate(OWNER.token, request.id, "estimate_issued", "", null);
  await server.reportAct(OP, "cost_examples", null, null);
  return { projectId, slug: project.slug, orderId, reference };
}
