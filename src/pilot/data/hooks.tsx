import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PilotRepository } from "./repository";
import { OFFERS } from "./offers";
import type { OwnerSession, PhotoUpload, PilotServer, ProjectFields, VersionView } from "./server";
import { getSession, setSession, subscribeSession } from "./session";
import { visitorId } from "./session";
import type { ProjectDraft } from "./types";

const Ctx = createContext<PilotRepository | null>(null);

export function RepoProvider({ repository, children }: { repository: PilotRepository; children: ReactNode }) {
  return <Ctx.Provider value={repository}>{children}</Ctx.Provider>;
}

export function useRepo(): PilotRepository {
  const repo = useContext(Ctx);
  if (!repo) throw new Error("useRepo must be used within RepoProvider");
  return repo;
}

const KEY = "pilot";
export function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: [KEY] });
}

export function useOffer() {
  const repo = useRepo();
  const q = useQuery({ queryKey: [KEY, "offer"], queryFn: () => repo.getOffer() });
  return q.data ? OFFERS[q.data] : undefined;
}
export function useDraft() { const repo = useRepo(); return useQuery({ queryKey: [KEY, "draft"], queryFn: () => repo.getDraft() }); }

/** The simulated owner, read from the pilot session. */
export function useAccount() {
  const session = useSession();
  return { data: session ? { businessName: session.business.name, slug: session.business.slug } : null, isLoading: false };
}

const ServerCtx = createContext<PilotServer | null>(null);
export function ServerProvider({ server, children }: { server: PilotServer; children: ReactNode }) {
  return <ServerCtx.Provider value={server}>{children}</ServerCtx.Provider>;
}
export function useServer(): PilotServer {
  const server = useContext(ServerCtx);
  if (!server) throw new Error("useServer must be used within ServerProvider");
  return server;
}

/** The owner this browser is acting as, or null. */
export function useSession(): OwnerSession | null {
  return useSyncExternalStore(subscribeSession, getSession, () => null);
}
/** Switches who this browser acts as and drops everything loaded for the previous role. */
export function useSwitchSession() {
  const qc = useQueryClient();
  return (next: OwnerSession | null) => { setSession(next); qc.removeQueries({ queryKey: [KEY, "srv"] }); };
}
const SRV = [KEY, "srv"] as const;
export function useRefreshServer() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: SRV });
}
export function useMyBusiness() {
  const server = useServer();
  const session = useSession();
  return useQuery({ queryKey: [...SRV, "mine", session?.token ?? ""], queryFn: () => server.myBusiness(session!.token), enabled: Boolean(session) });
}
const dataUrl = (b64: string | null) => (b64 ? `data:image/jpeg;base64,${b64}` : null);
/** An owner's private copy of a photo. Keyed by the session, so another role never sees a cached one. */
export function useOwnerImage(assetId: string | undefined): string | null {
  const server = useServer();
  const session = useSession();
  const q = useQuery({ queryKey: [...SRV, "own-img", session?.token ?? "", assetId ?? ""], queryFn: () => server.myAsset(session!.token, assetId!), enabled: Boolean(session && assetId) });
  return dataUrl(q.data ?? null);
}
/** A photo from the public allowlist. Missing once it has been withdrawn. */
export function usePublicImage(assetId: string | undefined): string | null {
  const server = useServer();
  const q = useQuery({ queryKey: [...SRV, "pub-img", assetId ?? ""], queryFn: () => server.publicAsset(assetId!), enabled: Boolean(assetId), staleTime: 0 });
  return dataUrl(q.data ?? null);
}

export function fieldsFromDraft(d: ProjectDraft): ProjectFields {
  return { trade: d.trade, metro: d.metro, area_label: d.area.trim(), postal_code: (d.postal ?? "").trim(), project_type: d.projectType.trim(), problem: d.problem.trim(), work: d.work.trim(), kept: d.kept.trim(), duration_days: d.durationDays.trim(), completed_month: d.completed, materials: d.materials.trim() };
}
export function draftFromVersion(v: VersionView, businessName: string, projectId: string): Partial<ProjectDraft> {
  return { businessName, trade: v.trade as ProjectDraft["trade"], metro: v.metro as ProjectDraft["metro"], area: v.area_label, postal: v.postal_code ?? "", projectType: v.project_type, problem: v.problem, work: v.work, kept: v.kept,
    durationDays: v.duration_days ? String(v.duration_days) : "", completed: v.completed_month ?? "", materials: v.materials, serverProjectId: projectId };
}

/** Saves the local draft to the owner's private projects on the server, then clears it here. Throws on any failure and keeps the draft. */
export function useSaveDraftToServer() {
  const repo = useRepo();
  const server = useServer();
  const qc = useQueryClient();
  return async (session: OwnerSession, draft: ProjectDraft) => {
    const photos: PhotoUpload[] = [];
    for (const [kind, id, origId, kept] of [["after", draft.photoId, draft.photoOrigId, draft.keptPhotoId], ["before", draft.beforeId, draft.beforeOrigId, draft.keptBeforeId]] as const) {
      if (!id) continue;
      if (kept && kept === id) { photos.push({ kind, keep: true }); continue; }
      const derivative = await repo.getPhoto(id);
      if (!derivative) continue;
      photos.push({ kind, derivative, original: (origId ? await repo.getPhoto(origId) : null) ?? derivative });
    }
    const saved = await server.saveProject(session.token, draft.serverProjectId ?? null, fieldsFromDraft(draft), photos);
    for (const id of [draft.photoId, draft.photoOrigId, draft.beforeId, draft.beforeOrigId]) if (id) await repo.deletePhoto(id);
    await repo.clearDraft();
    await qc.invalidateQueries({ queryKey: [KEY] });
    return saved;
  };
}

/** A local address for a stored photo. It never leaves this browser and is released when no longer shown. */
export function usePhotoUrl(id: string | null | undefined): string | null {
  const repo = useRepo();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) { setUrl(null); return; }
    let live = true;
    let made: string | null = null;
    void repo.getPhoto(id).then((blob) => {
      if (!live || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => { live = false; if (made) URL.revokeObjectURL(made); setUrl(null); };
  }, [id, repo]);
  return url;
}

/** Persists the draft and keeps every reader of it current. */
export function useSaveDraft() {
  const repo = useRepo();
  const qc = useQueryClient();
  return async (draft: import("./types").ProjectDraft) => {
    qc.setQueryData([KEY, "draft"], draft);
    await repo.saveDraft(draft);
  };
}

/** Counts a step for this browser's anonymous id. A failed count never blocks the person, and nothing typed is ever sent. */
export function useTrack() {
  const server = useServer();
  return {
    business: (name: Exclude<import("./server").BusinessStep, "exit">, source: string | null = null) => { void server.eventRecord(visitorId(), "business", name, source, null, null).catch(() => undefined); },
    homeowner: (name: "landing" | "form_started", slug: string, source: string) => { void server.eventRecord(visitorId(), "homeowner", name, source, slug, null).catch(() => undefined); },
    exit: (reason: import("./server").ExitReason) => server.eventRecord(visitorId(), "business", "exit", null, null, reason),
  };
}
