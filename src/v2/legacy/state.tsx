import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import {
  type Approvals, type Draft, type Order, type PageJob, type PageJobInput, NO_APPROVALS,
  addPageJob, draftFromPageJob, draftHash, placeOrder as placeOrderPure,
} from "./logic";

export interface SessionProfile { name: string; city: string; services: string[]; about: string }
export interface Outcome { estimates: number | null; wins: string }

interface Store {
  draft: Draft | null;
  approvals: Approvals;
  orders: Order[];
  lastOrder: Order | null;
  profile: SessionProfile | null;
  outcome: Outcome;
  /** Work shown on the free page. Independent of the ad draft and of orders. */
  jobs: PageJob[];
  /** The job the add form just handled, shown once on the page. */
  justAdded: { id: string; duplicate: boolean } | null;
  clearJustAdded: () => void;
  addJob: (input: PageJobInput) => { job: PageJob; duplicate: boolean };
  removeJob: (id: string) => void;
  promoteJob: (job: PageJob) => void;
  saveDraft: (d: Draft) => void;
  approve: (a: { business: boolean; homeowner: boolean }) => void;
  placeOrder: () => { order: Order; duplicate: boolean } | null;
  startAnother: () => void;
  saveProfile: (p: SessionProfile | null) => void;
  setOutcome: (o: Outcome) => void;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

/** Memory only. Nothing is written to storage or sent anywhere; a reload clears it. */
export function V2Provider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [approvals, setApprovals] = useState<Approvals>(NO_APPROVALS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ estimates: null, wins: "unknown" });
  const [jobs, setJobs] = useState<PageJob[]>([]);
  const jobsRef = useRef<PageJob[]>([]);
  const [justAdded, setJustAdded] = useState<{ id: string; duplicate: boolean } | null>(null);
  const clearJustAdded = useCallback(() => setJustAdded(null), []);
  const ordersRef = useRef<Order[]>([]);
  const blobRef = useRef<string>("");

  const saveDraft = useCallback((d: Draft) => {
    // Free a replaced local photo unless a placed order still shows it.
    const old = blobRef.current;
    if (old && old !== d.photoUrl && !ordersRef.current.some((o) => o.draft.photoUrl === old) && !jobsRef.current.some((j) => j.photoUrl === old)) URL.revokeObjectURL(old);
    blobRef.current = d.photoUrl.startsWith("blob:") ? d.photoUrl : "";
    setDraft(d);
  }, []);

  const approve = useCallback((a: { business: boolean; homeowner: boolean }) => {
    setApprovals({ ...a, hash: draft ? draftHash(draft) : "" });
  }, [draft]);

  const placeOrder = useCallback(() => {
    if (!draft) return null;
    const res = placeOrderPure(ordersRef.current, draft, new Date());
    ordersRef.current = res.orders;
    setOrders(res.orders);
    setLastOrder(res.order);
    return { order: res.order, duplicate: res.duplicate };
  }, [draft]);

  const addJob = useCallback((input: PageJobInput) => {
    const res = addPageJob(jobsRef.current, input, new Date());
    jobsRef.current = res.jobs;
    setJobs(res.jobs);
    setJustAdded({ id: res.job.id, duplicate: res.duplicate });
    return { job: res.job, duplicate: res.duplicate };
  }, []);

  // A local photo is released only when no page job, ad draft or order still shows it.
  const release = useCallback((url: string) => {
    if (!url.startsWith("blob:")) return;
    if (blobRef.current === url || jobsRef.current.some((j) => j.photoUrl === url) || ordersRef.current.some((o) => o.draft.photoUrl === url)) return;
    URL.revokeObjectURL(url);
  }, []);

  const removeJob = useCallback((id: string) => {
    const gone = jobsRef.current.find((j) => j.id === id);
    if (!gone) return;
    jobsRef.current = jobsRef.current.filter((j) => j.id !== id);
    setJobs(jobsRef.current);
    release(gone.photoUrl);
  }, [release]);

  // Resetting the page clears its work. The ad draft and orders are left alone.
  const saveProfile = useCallback((p: SessionProfile | null) => {
    setProfile(p);
    if (p) return;
    const gone = jobsRef.current;
    jobsRef.current = [];
    setJobs([]);
    gone.forEach((j) => release(j.photoUrl));
  }, [release]);

  // The ad gets a copy of the job, and approvals start again from nothing.
  const promoteJob = useCallback((job: PageJob) => {
    if (!profile) return;
    saveDraft(draftFromPageJob(job, profile.name));
    setApprovals(NO_APPROVALS);
  }, [profile, saveDraft]);

  const startAnother = useCallback(() => {
    blobRef.current = "";
    setDraft(null);
    setApprovals(NO_APPROVALS);
  }, []);

  const resetAll = useCallback(() => {
    ordersRef.current = [];
    jobsRef.current = [];
    setJobs([]);
    blobRef.current = "";
    setDraft(null);
    setApprovals(NO_APPROVALS);
    setOrders([]);
    setLastOrder(null);
    setProfile(null);
    setOutcome({ estimates: null, wins: "unknown" });
  }, []);

  const value = useMemo<Store>(() => ({
    draft, approvals, orders, lastOrder, profile, outcome, jobs, justAdded, clearJustAdded,
    addJob, removeJob, promoteJob, saveDraft, approve, placeOrder, startAnother, saveProfile, setOutcome, resetAll,
  }), [draft, approvals, orders, lastOrder, profile, outcome, jobs, justAdded, clearJustAdded, addJob, removeJob, promoteJob, saveDraft, approve, placeOrder, startAnother, saveProfile, resetAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useV2(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useV2 must be used within V2Provider");
  return s;
}
