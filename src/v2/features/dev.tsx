import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRepo } from "../data/hooks";

const DevContext = createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

export function DevPanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <DevContext.Provider value={value}>{children}</DevContext.Provider>;
}

export function useDevPanel() {
  const ctx = useContext(DevContext);
  if (!ctx) throw new Error("useDevPanel must be used within DevPanelProvider");
  return ctx;
}

export function useDevLog() {
  const repo = useRepo();
  const subscribe = useCallback((l: () => void) => repo.subscribe(l), [repo]);
  return useSyncExternalStore(subscribe, repo.snapshot, repo.snapshot);
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Shows what a company would be told. Nothing here leaves the browser. */
export function DevPanel() {
  const { open, setOpen } = useDevPanel();
  const { notifications, requests } = useDevLog();
  if (!open) return null;
  return (
    <aside className="r2-dev" aria-label="Dev panel">
      <header>
        <h2>Dev panel</h2>
        <button type="button" onClick={() => setOpen(false)}>Close</button>
      </header>
      <div className="r2-dev-body">
        <p>Simulated company notifications. Nothing is sent, and a reload clears this list. Saved requests: {requests.length}.</p>
        {notifications.length === 0 && <p>No requests yet. Send one from a project or company page.</p>}
        {[...notifications].reverse().map((n) => (
          <article key={n.id}>
            <p><strong>{n.subject}</strong></p>
            <p>To {n.to} at {time(n.at)}. Not sent.</p>
            <pre>{n.body}</pre>
          </article>
        ))}
      </div>
    </aside>
  );
}
