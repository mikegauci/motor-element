import Image from "next/image";

const descriptions = {
  details: "Upright American Muscle canvas showing the matte print and wrapped black edge",
  back: "Pine stretcher and rubber wall bumper on the back of the canvas",
  sizing: "Three canvas sizes displayed above a garage workbench for comparison",
  care: "Dusting the canvas with a soft, dry cloth",
  shipping: "Example of a canvas being packed in a cardboard box",
};

export function CanvasPhoto({ shot }: { shot: keyof typeof descriptions }) {
  const paired = shot === "details" || shot === "back";
  return (
    <Image
      src={`/images/product-info/canvas/${shot}.webp`}
      alt={descriptions[shot]}
      width={paired ? 640 : 1200}
      height={shot === "details" ? 800 : paired ? 640 : 675}
      sizes={paired ? "(min-width: 1024px) 300px, 50vw" : "(min-width: 1024px) 600px, 100vw"}
      className={paired ? "mb-4 aspect-[4/5] h-auto w-full object-cover" : "mb-4 h-auto w-full"}
    />
  );
}

export function CanvasDimensions({ sizes }: { sizes: { size: string; values: number[] }[] }) {
  return (
    <svg viewBox="0 0 330 145" className="mx-auto mb-4 w-full max-w-md" aria-hidden="true">
      <defs>
        <marker id="dimension-tip" markerWidth="5" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse">
          <path d="M0 0L5 3L0 6Z" className="fill-redline" />
        </marker>
      </defs>
      {sizes.map(({ size, values: [width, height] }, index) => {
        const w = width * 5;
        const h = height * 5;
        return (
          <g key={size} transform={`translate(${42 + index * 106 - w / 2} ${136 - h})`}>
            <rect width={w} height={h} className="fill-carbon stroke-muted" />
            <path
              d={`M0 -9H${w} M${w + 9} 0V${h}`}
              className="stroke-redline"
              markerStart="url(#dimension-tip)"
              markerEnd="url(#dimension-tip)"
            />
            <g textAnchor="middle" className="fill-white font-body text-xs">
              <text x={w / 2} y="-17">{width}″</text>
              <text x={w + 9} y={h / 2 + 4} strokeWidth="5" paintOrder="stroke" className="stroke-void">{height}″</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
