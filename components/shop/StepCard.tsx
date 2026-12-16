import Image from "next/image";
import { ContentIcon } from "@/components/shop/ContentIcon";
import type { ContentIconName } from "@/lib/content/schemas";

interface StepCardProps {
  number: string;
  title: string;
  description: string;
  icon: ContentIconName;
  image: { src: string; alt: string };
}

export function StepCard({ number, title, description, icon, image }: StepCardProps) {
  return (
    <div>
      <div className="relative aspect-[4/3]">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes="(min-width: 1280px) 395px, (min-width: 768px) 33vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span className="flex items-center gap-2 font-mono text-sm text-redline">
          <ContentIcon name={icon} size={18} /> {number}
        </span>
        <h3 className="font-heading text-2xl lg:text-3xl">{title}</h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-neutral-300">{description}</p>
    </div>
  );
}
