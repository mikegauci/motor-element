import Image from "next/image";
import { Camera, Maximize, Sun } from "lucide-react";

const tips = [
  { icon: Camera, text: "Side or ¾ angle" },
  { icon: Maximize, text: "Whole car in frame" },
  { icon: Sun, text: "Daylight, no harsh shadows" },
];

const examples = [
  { src: "/images/gallery/builds/nsx-before.jpg", alt: "Red Honda NSX photographed outdoors, whole car in frame" },
  {
    src: "/images/gallery/builds/supra-before-1.jpg",
    alt: "Silver Toyota Supra on grass at a three-quarter angle in daylight",
  },
  { src: "/images/gallery/builds/mustang-before-1.jpg", alt: "Grey Ford Mustang side-on by a mountain road in daylight" },
];

export default function PhotoTips() {
  return (
    <div className="mt-3 border border-border bg-obsidian p-3">
      <p className="font-sub text-[11px] font-bold uppercase tracking-widest text-white">
        Photo tips
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {tips.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-1.5 font-body text-xs text-muted">
            <Icon size={13} className="shrink-0 text-ignition" />
            {text}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        {examples.map(({ src, alt }) => (
          <div key={src} className="relative aspect-[4/3] flex-1 overflow-hidden border border-border">
            <Image src={src} alt={`Good example: ${alt}`} fill sizes="120px" className="object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}
