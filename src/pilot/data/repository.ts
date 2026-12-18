/**
 * The pilot's only data access. Pages talk to PilotRepository; the store behind
 * it is a test-only browser database (IndexedDB), with memory as the fallback.
 * Nothing here reaches a server.
 */
import { DEFAULT_OFFER, isOfferId } from "./offers";
import type { OfferId, ProjectDraft, SavedProject, TestAccount } from "./types";

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  clear(): Promise<void>;
}

export interface PilotRepository {
  /** One offer per visitor: assigned on first read and kept. */
  getOffer(): Promise<OfferId>;
  /** Tester tool only. */
  setOffer(id: OfferId): Promise<void>;
  getDraft(): Promise<ProjectDraft | null>;
  saveDraft(draft: ProjectDraft): Promise<void>;
  clearDraft(): Promise<void>;
  putPhoto(blob: Blob): Promise<string>;
  getPhoto(id: string): Promise<Blob | null>;
  deletePhoto(id: string): Promise<void>;
  getAccount(): Promise<TestAccount | null>;
  /** Simulated owner claim. */
  claim(businessName: string): Promise<TestAccount>;
  listProjects(): Promise<SavedProject[]>;
  getProject(id: string): Promise<SavedProject | null>;
  /** Moves the current draft onto the owner's free page. Safe to call twice. */
  saveDraftAsProject(): Promise<SavedProject | null>;
  removeProject(id: string): Promise<void>;
  reset(): Promise<void>;
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, unknown>();
  return {
    async get<T>(key: string) { return map.get(key) as T | undefined; },
    async set(key, value) { map.set(key, value); },
    async del(key) { map.delete(key); },
    async clear() { map.clear(); },
  };
}

const DB_NAME = "revvin-pilot-test";
const STORE = "kv";

/** `name` picks the database, so the business app demo keeps its records apart from the pilot test store. */
export function indexedDbStore(factory: IDBFactory, name: string = DB_NAME): KeyValueStore {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open(name, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  }));
  const run = async <T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  return {
    get: <T>(key: string) => run<T | undefined>("readonly", (s) => s.get(key)),
    set: async (key, value) => { await run("readwrite", (s) => s.put(value, key)); },
    del: async (key) => { await run("readwrite", (s) => s.delete(key)); },
    clear: async () => { await run("readwrite", (s) => s.clear()); },
  };
}

/** Uses the browser database, and quietly falls back to memory when it is blocked. */
export function resilientStore(primary: KeyValueStore, fallback: KeyValueStore = memoryStore()): KeyValueStore {
  let active = primary;
  const guard = <A extends unknown[], R>(pick: (s: KeyValueStore) => (...a: A) => Promise<R>) => async (...a: A): Promise<R> => {
    try { return await pick(active).apply(active, a); }
    catch { active = fallback; return pick(active).apply(active, a); }
  };
  return {
    get: guard((s) => s.get) as KeyValueStore["get"],
    set: guard((s) => s.set),
    del: guard((s) => s.del),
    clear: guard((s) => s.clear),
  };
}

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

export function emptyDraft(preset: Partial<ProjectDraft> = {}): ProjectDraft {
  return { id: newId(), businessName: "", trade: "", metro: "", area: "", projectType: "", problem: "", work: "", kept: "", durationDays: "", completed: "", materials: "", photoId: null, beforeId: null, updatedAt: new Date().toISOString(), ...preset };
}

export function createPilotRepository(store: KeyValueStore = memoryStore()): PilotRepository {
  const projects = async () => (await store.get<SavedProject[]>("projects")) ?? [];
  const repo: PilotRepository = {
    async getOffer() {
      const saved = await store.get<unknown>("offer");
      if (isOfferId(saved)) return saved;
      await store.set("offer", DEFAULT_OFFER);
      return DEFAULT_OFFER;
    },
    async setOffer(id) { if (isOfferId(id)) await store.set("offer", id); },
    async getDraft() { return (await store.get<ProjectDraft>("draft")) ?? null; },
    async saveDraft(draft) { await store.set("draft", { ...draft, updatedAt: new Date().toISOString() }); },
    async clearDraft() { await store.del("draft"); },
    async putPhoto(blob) { const id = newId(); await store.set(`photo:${id}`, blob); return id; },
    async getPhoto(id) { return (await store.get<Blob>(`photo:${id}`)) ?? null; },
    async deletePhoto(id) { await store.del(`photo:${id}`); },
    async getAccount() { return (await store.get<TestAccount>("account")) ?? null; },
    async claim(businessName) {
      const existing = await repo.getAccount();
      if (existing) return existing;
      const account: TestAccount = { businessName: businessName.trim(), claimedAt: new Date().toISOString(), test: true };
      await store.set("account", account);
      return account;
    },
    listProjects: projects,
    async getProject(id) { return (await projects()).find((p) => p.id === id) ?? null; },
    async saveDraftAsProject() {
      const draft = await repo.getDraft();
      if (!draft || draft.sample) return null;
      const list = await projects();
      const saved: SavedProject = { ...draft, savedAt: new Date().toISOString() };
      await store.set("projects", [saved, ...list.filter((p) => p.id !== draft.id)]);
      await store.del("draft");
      return saved;
    },
    async removeProject(id) {
      const list = await projects();
      const gone = list.find((p) => p.id === id);
      if (!gone) return;
      await store.set("projects", list.filter((p) => p.id !== id));
      for (const photo of [gone.photoId, gone.beforeId]) if (photo) await store.del(`photo:${photo}`);
    },
    async reset() { await store.clear(); },
  };
  return repo;
}

/** The one place that picks the store. */
export function createBrowserRepository(): PilotRepository {
  const factory = typeof indexedDB !== "undefined" ? indexedDB : null;
  return createPilotRepository(factory ? resilientStore(indexedDbStore(factory)) : memoryStore());
}
