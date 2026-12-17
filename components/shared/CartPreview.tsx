"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CartItem } from "@/hooks/useCart";
import { getBlankMockupImage } from "@/components/shop/customizer/constants";
import { buildMockupThumbnail } from "@/components/shop/customizer/helpers";
import { LoaderCircle, X, ZoomIn } from "lucide-react";
import { EditTrigger, type CartEditAction } from "@/components/shared/cartEdit";

export function CartPreview({ src, title, blank, failed, badge, item, edit }: {
  item?: CartItem;
  edit?: CartEditAction | null;
  src: string | null;
  title: string;
  blank?: string | null;
  failed?: boolean;
  badge?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = src || blank;
  const thumbnail = useRef<HTMLImageElement>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [large, setLarge] = useState<string>();

  // Older carts store a 400px JPEG. Rebuild it on demand from the full
  // print file, which already includes the shopper's placement and text.
  useEffect(() => {
    if (!upgrade || !item?.artworkUrl || item.lineKind || item.illustrationMode === "designer") return;
    const side = item.artworkSide ?? "front";
    const base = getBlankMockupImage(item.type, item.color, side, item.size);
    if (!base) return;
    let active = true;
    let url: string | undefined;
    buildMockupThumbnail(base, item.artworkUrl, { xPct: 0.5, yPct: 0.5, scale: 1 }, item.type, side, null, item.size)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setLarge(url);
      })
      .catch(() => { /* Keep the saved preview if the print file is unavailable. */ });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
      setLarge(undefined);
    };
  }, [upgrade, item, src]);
  function openPreview() {
    dialog.current?.showModal();
    if (item && (thumbnail.current?.naturalWidth ?? 0) <= 400) setUpgrade(true);
  }
  const picture = (
    <>
      {image && <Image ref={thumbnail} src={image} alt={title} fill unoptimized sizes="96px" className="object-cover" />}
      {badge && (
        <span className="absolute left-0 top-0 bg-ignition px-1.5 py-0.5 font-sub text-[9px] font-bold uppercase tracking-widest text-white">
          {badge}
        </span>
      )}
    </>
  );
  const status = src ? <ZoomIn size={13} /> : failed ? <X size={13} /> : <LoaderCircle aria-label="Loading artwork" className="animate-spin" size={14} />;
  return (
    <>
      {edit ? (
        <div className="relative h-full w-full">
          <EditTrigger action={edit} className="relative block h-full w-full">
            {picture}
          </EditTrigger>
          <button
            type="button"
            aria-label={`Enlarge ${title} preview`}
            disabled={!src}
            onClick={openPreview}
            className="absolute bottom-0 right-0 flex h-8 w-8 cursor-zoom-in items-end justify-end p-1 disabled:cursor-default"
          >
            <span className="rounded-full bg-black/70 p-1 text-white">{status}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-label={`Enlarge ${title} preview`}
          className="group relative block h-full w-full cursor-zoom-in disabled:cursor-default"
          disabled={!src}
          onClick={openPreview}
        >
          {picture}
          <span className="absolute bottom-1 right-1 rounded-full bg-black/70 p-1 text-white">{status}</span>
        </button>
      )}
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
          {src && <Image src={large ?? src} alt={title} fill unoptimized className="object-contain" />}
        </div>
      </dialog>
    </>
  );
}
