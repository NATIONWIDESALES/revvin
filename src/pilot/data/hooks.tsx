import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PilotRepository } from "./repository";
import { OFFERS } from "./offers";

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
export function useAccount() { const repo = useRepo(); return useQuery({ queryKey: [KEY, "account"], queryFn: () => repo.getAccount() }); }
export function useProjects() { const repo = useRepo(); return useQuery({ queryKey: [KEY, "projects"], queryFn: () => repo.listProjects() }); }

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
