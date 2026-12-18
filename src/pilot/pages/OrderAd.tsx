import { useQuery } from "@tanstack/react-query";
import { metroName } from "../data/catalog";
import { useOwnerImage, useServer } from "../data/hooks";
import type { Creative } from "../data/server";
import { SponsoredAd } from "../ui";

/**
 * The proposed placement for a promotion under review or at test checkout, drawn from the creative the server holds.
 * The area in the credit strip is the approved location label of the public project; when that cannot be read it is left out.
 */
export function OrderAd({ creative, sponsor, destination, projectType }: { creative: Creative; sponsor: string; destination: string; projectType: string }) {
  const server = useServer();
  const photo = useOwnerImage(creative.asset_id ?? undefined);
  const pub = useQuery({ queryKey: ["pilot", "srv", "public", creative.slug], queryFn: () => server.publicProject(creative.slug), staleTime: 0 });
  const p = pub.data;
  const area = p ? [p.area_label === "Region only" ? "" : p.area_label, metroName(p.metro)].filter(Boolean).join(", ") : "";
  const full = typeof window === "undefined" ? destination : `${window.location.host}${destination}`;
  return (
    <SponsoredAd
      ad={{ business: sponsor, headline: creative.headline, body: creative.body, destination, area: area || undefined }}
      photo={photo ? { src: photo, alt: `${projectType}, finished` } : null}
      open={{ to: destination }}
      destination={<>Opens only this page: <span className="pl-mono">{full}</span></>}
    />
  );
}
