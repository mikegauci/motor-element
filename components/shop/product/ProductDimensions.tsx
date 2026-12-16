import type { ProductType } from "@/types/product";

function Arrows() {
  return (
    <defs>
      <marker id="dimension-tip" markerWidth="5" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse">
        <path d="M0 0L5 3L0 6Z" className="fill-redline" />
      </marker>
    </defs>
  );
}

function Measurement({ d }: { d: string }) {
  return (
    <path d={d} fill="none" className="stroke-redline"
      markerStart="url(#dimension-tip)" markerEnd="url(#dimension-tip)" />
  );
}

function GarmentGuide({ hoodie }: { hoodie: boolean }) {
  return (
    <svg viewBox="0 0 330 170" className="mx-auto mb-4 w-full max-w-md" role="img"
      aria-label="Lay the garment flat. Measure across the chest below the sleeves and from the high point of the shoulder to the hem.">
      <Arrows />
      <g className="fill-carbon stroke-muted" strokeLinejoin="round">
        {hoodie && <path d="M133 38 Q133 4 160 4 Q187 4 187 38 L160 54Z" />}
        <path d={hoodie
          ? "M140 31 L112 42 L71 140 L91 148 L112 85 V158 H208 V85 L229 148 L249 140 L208 42 L180 31 Q160 48 140 31Z"
          : "M140 31 L112 42 L82 74 L105 91 L112 78 V158 H208 V78 L215 91 L238 74 L208 42 L180 31 Q160 60 140 31Z"} />
        {hoodie && <path d="M126 145 V137 Q139 131 139 118 H181 Q181 131 194 137 V145Z" />}
      </g>
      <path d="M140 31H272 M208 158H272" strokeDasharray="3 4" className="stroke-muted" />
      <Measurement d="M112 96H208 M265 31V158" />
      <g className="fill-white font-body text-xs" textAnchor="middle">
        <text x="160" y="87">Chest width</text>
        <text x="296" y="98">Length</text>
      </g>
    </svg>
  );
}

export default function ProductDimensions({ type, sizes }: {
  type: ProductType;
  sizes?: { size: string; values: number[] }[];
}) {
  if (type === "t-shirt" || type === "hoodie") return <GarmentGuide hoodie={type === "hoodie"} />;
  if (type === "mug") {
    return (
      <div className="mb-4 grid grid-cols-2 text-center text-white">
        {[11, 15].map(oz => (
          <p key={oz}>{oz} fl oz <span className="text-muted">/ {Math.round(oz * 29.5735)} ml</span></p>
        ))}
      </div>
    );
  }
  if (!sizes?.length) return null;
  const cell = 330 / sizes.length;
  const scale = Math.min(100 / Math.max(...sizes.map(s => s.values[1])),
    (cell - 30) / Math.max(...sizes.map(s => s.values[0])));
  return (
    <svg viewBox="0 0 330 145" className="mx-auto mb-4 w-full max-w-md" aria-hidden="true">
      <Arrows />
      {sizes.map(({ size, values: [width, height] }, index) => {
        const w = width * scale;
        const h = height * scale;
        return (
          <g key={size} transform={`translate(${cell * (index + 0.5) - 12 - w / 2} ${136 - h})`}>
            <rect width={w} height={h} className="fill-carbon stroke-muted" />
            <Measurement d={`M0 -9H${w} M${w + 9} 0V${h}`} />
            <g textAnchor="middle" className="fill-white font-body text-xs">
              <text x={w / 2} y="-17">{width}″</text>
              <text x={w + 12} y={h / 2 + 4} strokeWidth="5" paintOrder="stroke" className="stroke-void">{height}″</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
