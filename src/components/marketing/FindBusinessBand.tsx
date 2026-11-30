import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BusinessFinder, { HOME_FINDER_EVENTS } from "@/components/marketing/BusinessFinder";
import { loadSupabase } from "@/lib/supabaseLazy";
import { DEFAULT_VIEW, clusterLabel, directoryClusters, type DirectoryCluster } from "@/lib/directory";
import { bandCountLine, cachedValue, clusterSpots } from "@/lib/findBusiness";

const HOUR = 60 * 60 * 1000;
const [[minLng, minLat], [maxLng, maxLat]] = DEFAULT_VIEW.bounds;

export default function FindBusinessBand() {
  const [count, setCount] = useState<number | null>(null);
  const [clusters, setClusters] = useState<DirectoryCluster[]>([]);

  useEffect(() => {
    cachedValue("revvin_dir_count", HOUR, async () => {
      const db = await loadSupabase();
      const { data, error } = await db.rpc("fn_directory_public_count" as never);
      if (error) throw error;
      return Number(data);
    }).then((n) => setCount(Number.isFinite(n) && n > 0 ? n : null)).catch(() => setCount(null));
    cachedValue("revvin_dir_clusters", HOUR, () =>
      directoryClusters({ minLat, minLng, maxLat, maxLng }, 3)).then(setClusters).catch(() => setClusters([]));
  }, []);

  const spots = clusterSpots(clusters, DEFAULT_VIEW.bounds, 8);

  return (
    <section id="find-your-business" aria-labelledby="find-heading" className="scroll-mt-20 border-y border-line bg-card">
      <div className="mk-wrap grid items-center gap-10 py-14 lg:min-h-[420px] lg:grid-cols-[1.05fr_.95fr]">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-wide text-green">Revvin Marketplace</p>
          <h2 id="find-heading" className="mt-2 font-display text-[clamp(30px,4vw,48px)] leading-[1] text-forest">Is your business already on Revvin?</h2>
          <p className="mt-4 max-w-[36em] text-lg text-muted-foreground">{bandCountLine(count)}</p>
          <div className="mt-6"><BusinessFinder events={HOME_FINDER_EVENTS} /></div>
          <p className="mt-4"><Link to="/marketplace" className="font-semibold text-forest underline underline-offset-4">Browse the map</Link></p>
          <p className="mt-2 text-sm"><Link to="/marketplace?mode=earn" className="text-muted-foreground underline underline-offset-4 hover:text-forest">Looking to earn? See businesses paying referral rewards</Link></p>
        </div>
        <Link to="/marketplace" aria-label="Open the marketplace map" className="relative block h-[220px] overflow-hidden rounded-2xl border border-line bg-secondary lg:h-[340px]">
          <span aria-hidden className="absolute inset-0 opacity-60 [background-image:linear-gradient(hsl(var(--line))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--line))_1px,transparent_1px)] [background-size:40px_40px]" />
          <span aria-hidden className="absolute left-[8%] top-[18%] h-[62%] w-[80%] rounded-[45%_55%_40%_60%] bg-paper/80" />
          {spots.map((s) => (
            <span key={`${s.x}-${s.y}`} aria-hidden style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size }}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-card bg-green text-xs font-bold text-primary-foreground shadow">
              {clusterLabel(s.count)}
            </span>
          ))}
          <span className="absolute bottom-3 left-3 rounded-md bg-card px-2.5 py-1 text-sm font-semibold text-forest shadow-sm">Open the map</span>
        </Link>
      </div>
    </section>
  );
}
