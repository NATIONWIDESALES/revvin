import qrcode from "qrcode-generator";

/** Plain vector QR for a member link. */
export default function TeamQr({ value, size = 120, label }: { value: string; size?: number; label: string }) {
  const q = qrcode(0, "M"); q.addData(value); q.make();
  const n = q.getModuleCount(), pad = 2, total = n + pad * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + pad} ${r + pad}h1v1h-1z`;
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" className="rounded bg-white">
      <rect width={total} height={total} fill="#fff" /><path d={d} fill="#0F172A" />
    </svg>
  );
}
