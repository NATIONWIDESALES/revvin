import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { type Approvals, type Draft, type Order, NO_APPROVALS, draftHash, placeOrder as placeOrderPure } from "./logic";

export interface SessionProfile { name: string; city: string; services: string[]; about: string }
export interface Outcome { estimates: number | null; wins: string }

interface Store {
  draft: Draft | null;
  approvals: Approvals;
  orders: Order[];
  lastOrder: Order | null;
  profile: SessionProfile | null;
  outcome: Outcome;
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
  const ordersRef = useRef<Order[]>([]);
  const blobRef = useRef<string>("");

  const saveDraft = useCallback((d: Draft) => {
    // Free a replaced local photo unless a placed order still shows it.
    const old = blobRef.current;
    if (old && old !== d.photoUrl && !ordersRef.current.some((o) => o.draft.photoUrl === old)) URL.revokeObjectURL(old);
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

  const startAnother = useCallback(() => {
    blobRef.current = "";
    setDraft(null);
    setApprovals(NO_APPROVALS);
  }, []);

  const resetAll = useCallback(() => {
    ordersRef.current = [];
    blobRef.current = "";
    setDraft(null);
    setApprovals(NO_APPROVALS);
    setOrders([]);
    setLastOrder(null);
    setProfile(null);
    setOutcome({ estimates: null, wins: "unknown" });
  }, []);

  const value = useMemo<Store>(() => ({
    draft, approvals, orders, lastOrder, profile, outcome,
    saveDraft, approve, placeOrder, startAnother, saveProfile: setProfile, setOutcome, resetAll,
  }), [draft, approvals, orders, lastOrder, profile, outcome, saveDraft, approve, placeOrder, startAnother, resetAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useV2(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useV2 must be used within V2Provider");
  return s;
}
