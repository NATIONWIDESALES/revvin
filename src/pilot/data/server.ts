/**
 * The pilot's server access. Every call goes to a pilot_ function in this draft's
 * own test backend, with a pilot actor token or a private link token. The 1.0
 * sign-in client is not used, so no real account is ever attached to pilot data.
 * A failed call always throws. Nothing falls back to this browser.
 */
export type Screening = "not_submitted" | "pending_review" | "cleared_test" | "rejected";
export type Scope = "free_publication" | "paid_promotion";
export type RequestStatus = "received" | "contacted" | "qualified" | "estimate_scheduled" | "estimate_issued" | "won" | "lost" | "duplicate" | "invalid" | "unanswered";
export type RequestSource = "page" | "business_page" | "share" | "qr" | "estimate" | "own_ad" | "sponsored";
export type ProviderStatus = "not_applicable" | "requested" | "failed" | "acknowledged" | "escalated";

export interface AssetRef { id: string; kind: "after" | "before"; width: number; height: number }
export interface ProjectFields { trade: string; metro: string; area_label: string; postal_code: string; project_type: string; problem: string; work: string; kept: string; duration_days: string; completed_month: string; materials: string }
export interface VersionView { version_id: string; version_no: number; trade: string; metro: string; area_label: string; postal_code: string | null; project_type: string; problem: string; work: string; kept: string; duration_days: number | null; completed_month: string | null; materials: string; screening: Screening; screening_note: string | null; attested: boolean; assets: AssetRef[] }
export interface PermissionView { version_id: string; asset_id: string | null; scope: Scope; location_label: string; rights_source: string; granted_at: string; withdrawn_at: string | null }
export interface TakedownView { scope: "paid_promotion" | "all"; hidden?: boolean; provider_status: ProviderStatus; created_at: string; provider_ack_at: string | null }
export interface OwnerProject {
  id: string; slug: string; status: "private" | "published" | "withdrawn"; publish_free: boolean; latest: VersionView; public_version_id: string | null; paid_ok: boolean;
  review_link: { version_id: string; expires_at: string; used: boolean; expired: boolean } | null; permissions: PermissionView[];
  promotion: { status: string; ends_at: string } | null; takedown: TakedownView | null;
}
export interface OwnerBusiness { id: string; slug: string; name: string; trade: string; metro: string; service_areas: string[]; identity_status: "unverified" | "verified_test"; fixture: boolean; projects: OwnerProject[] }
export interface PublicProject {
  slug: string; trade: string; metro: string; area_label: string; project_type: string; problem: string; work: string; kept: string; duration_days: number | null; completed_month: string | null; materials: string;
  business: { name: string; slug: string; fixture: boolean; service_areas: string[] }; assets: AssetRef[]; paid_ok?: boolean; sponsored_now?: boolean;
}
export interface PublicBusiness { name: string; slug: string; trade: string; metro: string; fixture: boolean; service_areas: string[]; projects: PublicProject[] }
export type LinkState = "open" | "not_found" | "replaced" | "used" | "expired";
export interface ReviewView {
  state: LinkState; expires_at?: string; business?: { name: string; fixture: boolean }; location_labels?: string[];
  content?: Omit<VersionView, "postal_code" | "screening" | "screening_note" | "attested">; images?: { id: string; kind: "after" | "before"; data: string }[];
}
export interface RevokeView { state: "open" | "not_found"; business?: string; project_type?: string; free_active?: boolean; paid_active?: boolean; public_now?: boolean; takedown?: TakedownView | null }
export interface InboxRequest {
  id: string; reference: string; project_slug: string; project_type: string; source: RequestSource; name: string; postal_code: string; work_needed: string; timeframe: string;
  contact_method: "email" | "phone" | "text"; contact_value: string; status: RequestStatus; status_reason: string | null; estimate_day: string | null; created_at: string; updated_at: string;
  notification: "pending" | "delivered" | "failed" | null; events: { status: RequestStatus; reason: string | null; at: string }[];
}
export interface TesterState {
  settings: Record<string, boolean>;
  businesses: { id: string; slug: string; name: string; identity_status: string; fixture: boolean }[];
  versions: { version_id: string; project_id: string; business: string; project_type: string; version_no: number; screening: Screening; note: string | null }[];
  projects: { project_id: string; slug: string; business: string; paid_ok: boolean; promotion: string | null; link_open: boolean }[];
  takedowns: { id: string; project_id: string; scope: string; provider_status: ProviderStatus; attempts: number; created_at: string }[];
  notifications: { id: string; business: string; reference: string; status: string; attempts: number }[];
}
export type PhotoUpload = { kind: "after" | "before"; keep: true } | { kind: "after" | "before"; derivative: Blob; original: Blob };
export interface Attestation { authority: boolean; photo_rights: boolean; street_numbers: "visible" | "not_visible"; faces: "visible" | "not_visible"; plates: "visible" | "not_visible"; personal_info: "visible" | "not_visible" }
export interface RequestInput { slug: string; source: RequestSource; name: string; postal: string; work: string; timeframe: string; method: "email" | "phone" | "text"; value: string; authorized: boolean; key: string; trap: string }
export interface OwnerSession { token: string; business: { id: string; slug: string; name: string } }

export type OrderState = "draft" | "awaiting_rights" | "eligible" | "payment_pending" | "paid" | "in_review" | "rejected" | "scheduled" | "delivering" | "pause_requested" | "paused" | "completed" | "stopped" | "reconciled";
export type CheckKey = "business" | "rights" | "version" | "service_area" | "creative" | "delivery" | "budget" | "attribution" | "single_order";
export interface PromoCheck { key: CheckKey; ok: boolean; code?: string }
export interface ServerOffer { id: string; version: number; total_cents: number; media_cents: number; fee_cents: number; currency: "USD"; active_days: number; area_label: string }
export interface Creative { headline: string; body: string; asset_id: string | null; asset_sha: string | null; version_id: string; slug: string; business: string }
export interface PromotionReview {
  project_id: string; slug: string; offer: ServerOffer; checks: PromoCheck[]; eligible: boolean; creative: Creative | null; sponsor: string; destination: string; project_type: string;
  order: { id: string; state: OrderState; open: boolean } | null;
}
export interface RefundView { id: string; kind: "full_non_launch" | "full_rejection" | "partial_delivery" | "unused_media"; amount_cents: number; media_part_cents: number; fee_part_cents: number; status: "due" | "submitted" | "settled"; due_at: string; submitted_at: string | null; settled_at: string | null }
export interface OrderView {
  id: string; project_id: string; state: OrderState; pending_action: "pause" | "stop" | null; stop_reason: string | null; offer_id: string; offer_version: number;
  total_cents: number; media_cents: number; fee_cents: number; currency: "USD"; active_days: number; area_label: string; sponsor: string; destination: string; creative: Creative;
  created_at: string; paid_at: string | null; launched_at: string | null; ended_at: string | null; active_seconds: number;
  reconciliation: { paid_cents: number; processor_fee_cents: number; confirmed_spend_cents: number; refunds_settled_cents: number; active_seconds: number; successful_charges: number } | null;
  payment: { status: "pending" | "processing" | "succeeded" | "failed"; amount_cents: number; attempts: number; charges: number } | null;
  campaign: { spend_cents: number; spend_confirmed_at: string | null; landing_visits: number; requests: number } | null;
  refunds: RefundView[]; alerts: { id: string; kind: string; status: "open" | "confirmed" | "dismissed"; note: string | null; created_at: string }[];
  events: { from: OrderState | null; to: OrderState; kind: string; actor: string; note: string | null; at: string }[];
  calls: { method: string; result: string; acknowledged: boolean; at: string }[] | null;
}
export interface OpsOrder extends OrderView { business: string; business_id: string; identity_status: string; attribution: string; checks: PromoCheck[]; business_days_since_paid: number | null }
export interface OpsState {
  account: { eligible: boolean; aggregate_limit_cents: number; reserved_cents: number; spent_cents: number; global_stop: boolean } | null; provider: string;
  orders: OpsOrder[]; attribution_queue: { business_id: string; business: string }[];
}

export interface PilotServer {
  promotionReview(token: string, projectId: string): Promise<PromotionReview>;
  /** One explicit confirmation creates one order. The key makes a refresh or double tap return the same order. */
  orderStart(token: string, projectId: string, key: string, confirm: boolean, offer: ServerOffer): Promise<{ order_id: string; repeat: boolean }>;
  checkoutPay(token: string, orderId: string): Promise<{ result: "submitted" | "already_submitted" | "already_paid" }>;
  orderRetry(token: string, orderId: string, key: string, confirm: boolean): Promise<{ order_id: string; repeat: boolean }>;
  orderView(token: string, orderId: string): Promise<OrderView>;
  myOrders(token: string): Promise<{ id: string; project_id: string; state: OrderState; total_cents: number; created_at: string }[]>;
  orderRequest(token: string, orderId: string, action: "pause" | "stop" | "cancel"): Promise<{ result: string }>;
  sponsoredVisit(slug: string): Promise<void>;
  opsState(token: string): Promise<OpsState>;
  opsAct(token: string, action: string, id: string | null, value: string | null): Promise<{ result: string }>;
  simAct(token: string, action: string, id: string | null, value: string | null): Promise<{ result: string }>;
  createBusiness(name: string, trade: string, metro: string, serviceAreas: string[]): Promise<OwnerSession>;
  saveProject(token: string, projectId: string | null, fields: ProjectFields, photos: PhotoUpload[]): Promise<{ project_id: string; slug: string; version_id: string; version_no: number; changed: boolean }>;
  attest(token: string, versionId: string, answers: Attestation): Promise<{ screening: Screening; note: string }>;
  createReviewLink(token: string, versionId: string, hours: number): Promise<{ token: string; expires_at: string }>;
  setPublish(token: string, projectId: string, on: boolean): Promise<{ status: string }>;
  myBusiness(token: string): Promise<OwnerBusiness>;
  myAsset(token: string, assetId: string): Promise<string>;
  ownerWithdraw(token: string, projectId: string, scope: "paid_promotion" | "all"): Promise<TakedownView>;
  reviewOpen(link: string): Promise<ReviewView>;
  reviewDecide(link: string, input: { name: string; assetIds: string[]; free: boolean; paid: boolean; locationLabel: string; rightsSource: string; confirm: boolean }): Promise<{ revoke_token: string; free: boolean; paid: boolean }>;
  revokeOpen(link: string): Promise<RevokeView>;
  revoke(link: string, scope: "paid_promotion" | "all", reason: string): Promise<RevokeView>;
  publicList(metro: string, trade: string): Promise<PublicProject[]>;
  publicProject(slug: string): Promise<PublicProject | null>;
  publicAsset(assetId: string): Promise<string | null>;
  publicBusiness(slug: string): Promise<PublicBusiness | null>;
  submitRequest(input: RequestInput): Promise<{ reference: string; repeat: boolean }>;
  inbox(token: string): Promise<InboxRequest[]>;
  requestUpdate(token: string, requestId: string, status: RequestStatus, reason: string, estimateDay: string | null): Promise<{ status: RequestStatus }>;
  testerState(token: string): Promise<TesterState>;
  testerAct(token: string, action: string, id: string | null, value: string | null): Promise<{ ok?: boolean; token?: string; business?: OwnerSession["business"] }>;
}

export class ServerError extends Error {
  constructor(public code: string) { super(code); }
}

const MESSAGES: Record<string, string> = {
  network: "We could not reach the pilot server. Nothing was saved. Check the connection and try again.",
  pilot_disabled: "The pilot server is switched off here. Nothing was saved.",
  pilot_forbidden: "This belongs to another business, or your tester session has ended.",
  pilot_save_failed: "The save failed. Nothing was stored. Try again.",
  street_address: "Leave out the street address. A neighbourhood or part of town is enough.",
  phone_number: "Leave phone numbers out of the project text.",
  email_address: "Leave email addresses out of the project text.",
  invalid_postal: "Enter a US ZIP code or a Canadian postal code.",
  postal_outside_area: "That ZIP or postal code is outside this project's area.",
  image_has_metadata: "This photo still carries camera or location details. Add it again so we can clean it.",
  image_too_large: "This photo is too large after resizing. Try a different one.",
  image_not_jpeg: "This photo could not be prepared. Add it again.",
  photo_required: "Add one photo of the finished job.",
  version_superseded: "This project was edited after that. Open the newest version.",
  authority_required: "Confirm that you can publish this job and that you hold rights to the photos.",
  identity_required: "The business identity has not been checked yet.",
  attestation_required: "Confirm the photo questions first.",
  screening_required: "The photos are still waiting for review.",
  not_ready_to_publish: "This project cannot be published yet. It needs the property owner's approval for the free page.",
  link_expired: "This link has expired. Ask the contractor for a new one.",
  link_used: "This link was already used.",
  link_replaced: "This link was replaced by a newer one.",
  link_not_found: "This link does not exist.",
  name_required: "Enter your name.",
  scope_required: "Choose at least one use.",
  rights_required: "Say who took the photos.",
  location_required: "Choose how the location is shown.",
  main_photo_required: "The finished photo must be approved for the project to be shown.",
  project_unavailable: "This project is no longer available, so the request was not sent.",
  authorization_required: "Tick the box to allow this business to contact you.",
  invalid_name: "Enter your name.",
  invalid_work: "Describe the work in a sentence or two, without links.",
  invalid_timeframe: "Choose a timeframe.",
  invalid_contact: "Enter a valid email address or a 10 digit phone number.",
  request_refused: "This request could not be accepted. Remove any links and try again.",
  reason_required: "Add a short reason.",
  day_required: "Choose the estimate day.",
  paid_permission_required: "The property owner has not approved paid advertising for this project.",
  already_running: "A simulated promotion is already running for this project.",
  not_pending: "That version is no longer waiting.",
  confirmation_required: "Tick the confirmation box first.",
  offer_changed: "The offer changed since this page loaded. Reload to see the current price. Nothing was started.",
  offer_unavailable: "No offer is available right now.",
  not_eligible: "This project is not eligible right now. Reload to see what is missing. Nothing was started.",
  budget_unavailable: "The pilot's ad budget is not available right now. Nothing was started.",
  order_exists: "This project already has an open promotion.",
  no_pending_payment: "There is no payment waiting for this promotion.",
  bad_transition: "That step is not possible in the promotion's current state.",
  spend_unconfirmed: "The final ad spend is not confirmed yet, so this cannot be worked out.",
  alerts_open: "An alert on this promotion is still open. Confirm or dismiss it first.",
  refund_open: "A refund is still due or not yet settled.",
};

/** A plain sentence for a server refusal. Codes may carry a field after a colon. */
export function messageFor(err: unknown): string {
  const code = err instanceof ServerError ? err.code.split(":")[0] : "";
  return MESSAGES[code] ?? "Something went wrong and nothing was saved. Try again.";
}
export const errorCode = (err: unknown) => (err instanceof ServerError ? err.code.split(":")[0] : "unknown");

const toBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => reject(new ServerError("image_not_jpeg"));
  reader.readAsDataURL(blob);
});
async function measure(blob: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  try { return { width: bitmap.width, height: bitmap.height }; } finally { bitmap.close?.(); }
}

export function base64ToBlob(b64: string, type = "image/jpeg"): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Originals above this are not uploaded; the cleaned copy is stored as the private original instead. */
export const MAX_ORIGINAL_BYTES = 8 * 1024 * 1024;

export function createHttpServer(baseUrl: string, publishableKey: string, fetcher: typeof fetch = fetch): PilotServer {
  const rpc = async <T>(fn: string, body: Record<string, unknown>): Promise<T> => {
    let res: Response;
    try {
      res = await fetcher(`${baseUrl}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: JSON.stringify(body), referrerPolicy: "no-referrer" });
    } catch { throw new ServerError("network"); }
    if (!res.ok) {
      let code = "network";
      try { const j = await res.json() as { message?: string }; if (typeof j.message === "string" && /^[a-z_]+(:[a-z_]+)?$/.test(j.message)) code = j.message; else code = "server"; } catch { /* keep */ }
      throw new ServerError(code);
    }
    return await res.json() as T;
  };
  return {
    promotionReview: (token, projectId) => rpc("pilot_promotion_review", { p_token: token, p_project_id: projectId }),
    orderStart: (token, projectId, key, confirm, offer) => rpc("pilot_order_start", { p_token: token, p_project_id: projectId, p_key: key, p_confirm: confirm, p_offer_id: offer.id, p_offer_version: offer.version, p_total_cents: offer.total_cents }),
    checkoutPay: (token, orderId) => rpc("pilot_checkout_pay", { p_token: token, p_order_id: orderId }),
    orderRetry: (token, orderId, key, confirm) => rpc("pilot_order_retry", { p_token: token, p_order_id: orderId, p_key: key, p_confirm: confirm }),
    orderView: (token, orderId) => rpc("pilot_order_view", { p_token: token, p_order_id: orderId }),
    myOrders: (token) => rpc("pilot_my_orders", { p_token: token }),
    orderRequest: (token, orderId, action) => rpc("pilot_order_request", { p_token: token, p_order_id: orderId, p_action: action }),
    sponsoredVisit: async (slug) => { await rpc("pilot_sponsored_visit", { p_slug: slug }); },
    opsState: (token) => rpc("pilot_ops_state", { p_token: token }),
    opsAct: (token, action, id, value) => rpc("pilot_ops_act", { p_token: token, p_action: action, p_id: id, p_value: value }),
    simAct: (token, action, id, value) => rpc("pilot_sim_act", { p_token: token, p_action: action, p_id: id, p_value: value }),
    createBusiness: (name, trade, metro, areas) => rpc("pilot_create_business", { p_name: name, p_trade: trade, p_metro: metro, p_service_areas: areas }),
    async saveProject(token, projectId, fields, photos) {
      const p_photos = [];
      for (const ph of photos) {
        if ("keep" in ph) { p_photos.push(ph); continue; }
        const size = await measure(ph.derivative).catch(() => { throw new ServerError("image_not_jpeg"); });
        const original = ph.original.size <= MAX_ORIGINAL_BYTES && /^image\/(jpeg|png|webp)$/.test(ph.original.type) ? ph.original : ph.derivative;
        p_photos.push({ kind: ph.kind, derivative: await toBase64(ph.derivative), original: await toBase64(original), original_type: original === ph.derivative ? "image/jpeg" : original.type, ...size });
      }
      return rpc("pilot_save_project", { p_token: token, p_project_id: projectId, p_fields: fields, p_photos });
    },
    attest: (token, versionId, answers) => rpc("pilot_attest", { p_token: token, p_version_id: versionId, p_attest: answers }),
    createReviewLink: (token, versionId, hours) => rpc("pilot_create_review_link", { p_token: token, p_version_id: versionId, p_hours: hours }),
    setPublish: (token, projectId, on) => rpc("pilot_set_publish", { p_token: token, p_project_id: projectId, p_on: on }),
    myBusiness: (token) => rpc("pilot_my_business", { p_token: token }),
    myAsset: (token, assetId) => rpc("pilot_my_asset", { p_token: token, p_asset_id: assetId }),
    ownerWithdraw: (token, projectId, scope) => rpc("pilot_owner_withdraw", { p_token: token, p_project_id: projectId, p_scope: scope }),
    reviewOpen: (link) => rpc("pilot_review_open", { p_link: link }),
    reviewDecide: (link, i) => rpc("pilot_review_decide", { p_link: link, p_name: i.name, p_asset_ids: i.assetIds, p_free: i.free, p_paid: i.paid, p_location_label: i.locationLabel, p_rights_source: i.rightsSource, p_confirm: i.confirm }),
    revokeOpen: (link) => rpc("pilot_revoke_open", { p_link: link }),
    revoke: (link, scope, reason) => rpc("pilot_revoke", { p_link: link, p_scope: scope, p_reason: reason }),
    publicList: (metro, trade) => rpc("pilot_public_list", { p_metro: metro, p_trade: trade }),
    publicProject: (slug) => rpc("pilot_public_project", { p_slug: slug }),
    publicAsset: (assetId) => rpc("pilot_public_asset", { p_asset_id: assetId }),
    publicBusiness: (slug) => rpc("pilot_public_business", { p_slug: slug }),
    submitRequest: (i) => rpc("pilot_submit_request", { p_slug: i.slug, p_source: i.source, p_name: i.name, p_postal: i.postal, p_work: i.work, p_timeframe: i.timeframe, p_method: i.method, p_value: i.value, p_authorized: i.authorized, p_key: i.key, p_trap: i.trap }),
    inbox: (token) => rpc("pilot_inbox", { p_token: token }),
    requestUpdate: (token, requestId, status, reason, day) => rpc("pilot_request_update", { p_token: token, p_request_id: requestId, p_status: status, p_reason: reason, p_estimate_day: day }),
    testerState: (token) => rpc("pilot_tester_state", { p_token: token }),
    testerAct: (token, action, id, value) => rpc("pilot_tester_act", { p_token: token, p_action: action, p_id: id, p_value: value }),
  };
}

/** Used when no backend address is configured: every call fails loudly. */
export function unavailableServer(): PilotServer {
  return new Proxy({} as PilotServer, { get: () => async () => { throw new ServerError("network"); } });
}

export function createBrowserServer(): PilotServer {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  return url && key ? createHttpServer(url.replace(/\/$/, ""), key) : unavailableServer();
}
