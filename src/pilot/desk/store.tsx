/**
 * The business app demo's own store: one versioned record and its photos in a browser database that nothing else in the pilot reads.
 * It never reaches a server. The canned example company and the visitor's own test business are kept as separate books.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { indexedDbStore, memoryStore, resilientStore, type KeyValueStore } from "../data/repository";
import { emptyBook, isoDate, LIMITS, newId, type Book, type Site, type Ws } from "./logic";
import { DEMO_SITE, seedDemo } from "./seed";

export const DESK_DB = "revvin-desk-demo";
export const DESK_VERSION = 1;
const KEY = `state:v${DESK_VERSION}`;

export interface DeskState { v: typeof DESK_VERSION; theme: "light" | "dark"; site: Site | null; /** The website form as last typed, saved or not. */ draft: Site | null; books: Record<Ws, Book> }
export const freshDesk = (now = new Date()): DeskState => ({ v: DESK_VERSION, theme: "light", site: null, draft: null, books: { demo: seedDemo(isoDate(now), now), mine: emptyBook() } });
const valid = (s: unknown): s is DeskState => {
  const v = s as DeskState | undefined;
  return Boolean(v && v.v === DESK_VERSION && v.books && Array.isArray(v.books.demo?.jobs) && Array.isArray(v.books.mine?.jobs) && Array.isArray(v.books.demo?.customers) && Array.isArray(v.books.mine?.customers));
};

export function createDeskStore(): KeyValueStore {
  const factory = typeof indexedDB !== "undefined" ? indexedDB : null;
  return factory ? resilientStore(indexedDbStore(factory, DESK_DB)) : memoryStore();
}

interface Desk {
  ready: boolean; state: DeskState;
  set: (change: (s: DeskState) => DeskState) => void;
  /** Keeps a prepared photo in this browser. Null when the demo's photo limit is reached. */
  putPhoto: (blob: Blob) => Promise<string | null>;
  getPhoto: (id: string) => Promise<Blob | null>;
  dropPhoto: (id: string | null | undefined) => Promise<void>;
  resetMine: () => Promise<void>;
  resetDemo: () => Promise<void>;
}
const Ctx = createContext<Desk | null>(null);

export function DeskProvider({ store, children }: { store: KeyValueStore; children: ReactNode }) {
  const [state, setState] = useState<DeskState>(() => freshDesk());
  const [ready, setReady] = useState(false);
  const current = useRef(state);
  useEffect(() => {
    let live = true;
    store.get<unknown>(KEY).then((saved) => { if (live && valid(saved)) { current.current = saved; setState(saved); } }).catch(() => undefined).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [store]);
  const set = useCallback((change: (s: DeskState) => DeskState) => {
    const next = change(current.current);
    current.current = next; setState(next);
    void store.set(KEY, next).catch(() => undefined);
  }, [store]);
  const getPhoto = useCallback(async (id: string) => (await store.get<Blob>(`photo:${id}`)) ?? null, [store]);
  const value = useMemo<Desk>(() => {
    const photoIds = async () => (await store.get<string[]>("photos")) ?? [];
    const drop = async (ids: (string | null | undefined)[]) => {
      const gone = ids.filter(Boolean) as string[];
      for (const id of gone) await store.del(`photo:${id}`);
      await store.set("photos", (await photoIds()).filter((id) => !gone.includes(id)));
    };
    return {
      ready, state, set,
      async putPhoto(blob) {
        const ids = await photoIds();
        if (ids.length >= LIMITS.photos) return null;
        const id = newId();
        await store.set(`photo:${id}`, blob); await store.set("photos", [...ids, id]);
        return id;
      },
      getPhoto,
      async dropPhoto(id) { if (id) await drop([id]); },
      async resetMine() {
        const s = current.current;
        await drop([s.site?.ownPhotoId, s.draft?.ownPhotoId, ...s.books.mine.jobs.map((j) => j.photoId)]);
        set((x) => ({ ...x, site: null, draft: null, books: { ...x.books, mine: emptyBook() } }));
      },
      async resetDemo() {
        await drop(current.current.books.demo.jobs.map((j) => j.photoId));
        set((x) => ({ ...x, books: { ...x.books, demo: freshDesk().books.demo } }));
      },
    };
  }, [ready, state, set, store, getPhoto]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDesk(): Desk {
  const desk = useContext(Ctx);
  if (!desk) throw new Error("useDesk must be used within DeskProvider");
  return desk;
}
/** One workspace: its site, its records and a way to change them. The example company's site is fixed. */
export function useBook(ws: Ws) {
  const { state, set } = useDesk();
  const update = useCallback((change: (b: Book) => Book) => set((s) => ({ ...s, books: { ...s.books, [ws]: change(s.books[ws]) } })), [set, ws]);
  return { book: state.books[ws], site: ws === "demo" ? DEMO_SITE : state.site, update };
}
/** A photo kept in this browser, as an address the page can show. */
export function useDeskPhoto(id: string | null | undefined): string | null {
  const { getPhoto } = useDesk();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) { setUrl(null); return; }
    let made: string | null = null, live = true;
    void getPhoto(id).then((blob) => { if (live && blob) { made = URL.createObjectURL(blob); setUrl(made); } }).catch(() => undefined);
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [id, getPhoto]);
  return id ? url : null;
}
