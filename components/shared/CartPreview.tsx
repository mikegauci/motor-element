"use client";

import Image from "next/image";
import { useRef } from "react";
import { LoaderCircle, X, ZoomIn } from "lucide-react";

export function CartPreview({ src, title, blank, failed, badge }: {
  src: string | null;
  title: string;
  blank?: string | null;
  failed?: boolean;
  badge?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = src || blank;
  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge ${title} preview`}
        className="group relative block h-full w-full cursor-zoom-in disabled:cursor-default"
        disabled={!src}
        onClick={() => dialog.current?.showModal()}
      >
        {image && <Image src={image} alt={title} fill unoptimized sizes="96px" className="object-cover" />}
        {badge && (
          <span className="absolute left-0 top-0 bg-ignition px-1.5 py-0.5 font-sub text-[9px] font-bold uppercase tracking-widest text-white">
            {badge}
          </span>
        )}
        <span className="absolute bottom-1 right-1 rounded-full bg-black/70 p-1 text-white">
          {src ? <ZoomIn size={13} /> : failed ? <X size={13} /> : <LoaderCircle aria-label="Loading artwork" className="animate-spin" size={14} />}
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={`${title} preview`}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
        className="m-auto w-[min(92vw,80dvh,800px)] bg-carbon text-white backdrop:bg-black/80"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-2">
          <h3 className="font-heading text-xl">{title}</h3>
          <button type="button" className="p-2" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <div className="relative aspect-square">
          {src && <Image src={src} alt={title} fill unoptimized className="object-contain" />}
        </div>
      </dialog>
    </>
  );
}
