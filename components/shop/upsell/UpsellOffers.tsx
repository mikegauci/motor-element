"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CartPreview } from "@/components/shared/CartPreview";
import { useRouter } from "next/navigation";
import { Check, Plus, SlidersHorizontal, X } from "lucide-react";
import { useCart, type CartItem } from "@/hooks/useCart";
import { getBlankMockupImage } from "@/components/shop/customizer/constants";
import {
  BRAND_TEE_NAME,
  BUNDLE_DISCOUNT_PERCENT,
  UPSELL_DISMISS_KEY,
  bundleUnitPrice,
  designRef,
  formatCents,
  brandTeePrintPath,
  hasBrandTee,
  BRAND_TEE_DESIGNS,
  BRAND_TEE_POSITIONS,
  BRAND_TEE_LIST_PRICE_CENTS,
  BRAND_TEE_DISCOUNT_PERCENT,
} from "@/lib/shop/upsells";
import type { BrandTeeOffer, UpsellCatalog, UpsellProduct } from "@/types/upsell";
import { cartItemOppositeSideFeeCents } from "@/lib/shop/oppositeSide";
import {
  artworkPlacement,
  renderMockup,
  renderPrintFile,
  trimmedArtwork,
  uploadAsset,
} from "./upsellArtwork";
import { BUNDLE_PARAM, hasDesign, startBundleCustomize } from "@/components/shop/customizer/designHandoff";

import {
  bundleColor, bundlePreview, cachedPreview, closestColor, loadCatalog, unique,
} from "./previewCache";

function useObjectUrl(factory: (() => Promise<Blob>) | null, key: string) {
  const [state, setState] = useState<{ key: string; url: string | null; blob: Blob | null; failed: boolean }>();
  const factoryRef = useRef(factory);
  factoryRef.current = factory;
  useEffect(() => {
    const render = factoryRef.current;
    if (!render) return;
    let cancelled = false;
    let created: string | undefined;
    cachedPreview(key, render).then((blob) => {
      if (cancelled) return;
      created = URL.createObjectURL(blob);
      setState({ key, url: created, blob, failed: false });
    }).catch(() => {
      if (!cancelled) setState({ key, url: null, blob: null, failed: true });
    });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [key]);
  return state?.key === key ? state : { url: null, blob: null, failed: false };
}

function OptionSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  if (options.length < 2) return null;
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full border border-border bg-obsidian px-2 py-1.5 font-sub text-[11px] font-bold uppercase tracking-wider text-white focus:border-white focus:outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option === "Navy" && label === "Motor Element tee color" ? "Navy Blue" : option}
          </option>
        ))}
      </select>
    </label>
  );
}

function OfferCard({
  title,
  mockupUrl,
  blank,
  failed,
  listPrice,
  price,
  badge,
  busy,
  error,
  onAdd,
  onCustomize,
  addLabel = "Add to cart",
  busyLabel = "Adding…",
  secondaryLabel,
  onSecondary,
  onCancel,
  children,
}: {
  title: string;
  mockupUrl: string | null;
  blank: string | null;
  failed: boolean;
  listPrice?: number;
  price: number;
  badge?: string;
  busy: boolean;
  error: string | null;
  onAdd: () => void;
  onCustomize?: () => void;
  addLabel?: string;
  busyLabel?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onCancel?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 gap-3 border border-border bg-obsidian p-3">
      <div className="relative h-24 w-24 shrink-0 overflow-hidden bg-[#181818]">
        <CartPreview src={mockupUrl} title={title} blank={blank} failed={failed} badge={badge} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <h4 className="truncate font-heading text-base leading-tight text-white">{title}</h4>
          <p className="font-mono text-sm text-emerald-400">
            {listPrice != null && listPrice !== price && (
              <span className="mr-1.5 text-xs text-muted line-through">{formatCents(listPrice)}</span>
            )}
            {formatCents(price)}
          </p>
        </div>
        <div className="flex gap-2">{children}</div>
        <div className="mt-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAdd}
            disabled={busy || !mockupUrl}
            className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap bg-white px-3 py-2 font-sub text-[11px] font-bold uppercase tracking-widest text-void transition-colors hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {onSecondary ? <Check size={12} /> : <Plus size={12} />}
            {busy ? busyLabel : addLabel}
          </button>
          {onSecondary && secondaryLabel && (
            <button
              type="button"
              onClick={onSecondary}
              disabled={busy || !mockupUrl}
              className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap border border-border px-3 py-2 font-sub text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:border-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={12} />
              {secondaryLabel}
            </button>
          )}
          {onCustomize && (
            <button
              type="button"
              onClick={onCustomize}
              disabled={busy}
              aria-label={`Customize ${title}`}
              className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap border border-border px-3 py-2 font-sub text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:border-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SlidersHorizontal size={12} />
              Customize
            </button>
          )}
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="self-start font-sub text-[10px] font-bold uppercase tracking-widest text-muted transition-colors hover:text-white"
          >
            Cancel
          </button>
        )}
        {failed && <p className="font-body text-xs text-redline">Preview unavailable. Try another option.</p>}
        {error && <p className="font-body text-xs text-redline">{error}</p>}
      </div>
    </div>
  );
}

function BundleOffer({ product, anchor }: { product: UpsellProduct; anchor: CartItem }) {
  const { addItem, closeCart } = useCart();
  const router = useRouter();
  const colors = useMemo(() => unique(product.variants.map((v) => v.color)), [product]);
  const [color, setColor] = useState(() => bundleColor(product.type, colors, anchor.color));
  const sizes = useMemo(
    () => unique(product.variants.filter((v) => v.color === color).map((v) => v.size)),
    [product, color]
  );
  const [size, setSize] = useState(() => {
    const first = unique(product.variants.map((v) => v.size));
    return first.includes(anchor.size) ? anchor.size : first[0] ?? "";
  });
  const activeSize = sizes.includes(size) ? size : sizes[0] ?? "";
  const variant = product.variants.find((v) => v.color === color && v.size === activeSize);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDesigner = anchor.illustrationMode === "designer";
  const sourceRef = designRef(anchor);
  const artworkSource = isDesigner ? anchor.aiArtworkUrl ?? null : anchor.artworkUrl ?? null;
  const listPrice =
    (variant?.price ?? 0) +
    (isDesigner
      ? cartItemOppositeSideFeeCents({ ...anchor, type: product.type, artworkSide: "front", lineKind: "bundle" })
      : 0);

  const mockup = useObjectUrl(
    () => bundlePreview(product.type, color, activeSize, artworkSource),
    [product.type, color, activeSize, artworkSource].join("|")
  );
  const [canCustomize, setCanCustomize] = useState(false);
  useEffect(() => {
    setCanCustomize(!isDesigner && hasDesign(sourceRef));
  }, [isDesigner, sourceRef]);

  function customize() {
    if (!sourceRef) return;
    const id = startBundleCustomize({
      ref: sourceRef,
      slug: product.slug,
      color,
      size: activeSize,
    });
    if (!id) {
      setCanCustomize(false);
      setError("This design can no longer be edited here. Add it as it is.");
      return;
    }
    closeCart();
    router.push(`/product/${product.slug}?${BUNDLE_PARAM}=${id}`);
  }

  async function add() {
    if (!variant || !sourceRef || !mockup.blob) return;
    setBusy(true);
    setError(null);
    try {
      const designId = crypto.randomUUID();
      const thumbnailPromise = uploadAsset("thumbnail", mockup.blob, designId);
      const base = {
        productId: product.id,
        name: product.name,
        type: product.type,
        size: activeSize,
        color,
        price: variant.price,
        artworkSide: "front" as const,
        lineKind: "bundle" as const,
        bundleSourceRef: sourceRef,
      };
      if (isDesigner) {
        addItem({
          ...base,
          illustrationMode: "designer",
          thumbnailUrl: await thumbnailPromise,
          customerPhotoUrl: anchor.customerPhotoUrl,
          customerNotes: anchor.customerNotes,
          aiArtworkUrl: anchor.aiArtworkUrl,
          backgroundUrl: anchor.backgroundUrl,
          requestedText: anchor.requestedText,
          textPlacement: anchor.textPlacement,
          textCorner: anchor.textCorner,
          cornerImageUrl: anchor.cornerImageUrl,
          cornerImageLabel: anchor.cornerImageLabel,
        });
      } else {
        const art = await trimmedArtwork(artworkSource!);
        const placement = await artworkPlacement(product.type, color, activeSize, art);
        const [printUrl, thumbnailUrl] = await Promise.all([
          renderPrintFile(product.type, activeSize, art, placement).then((blob) => uploadAsset("print", blob, designId)),
          thumbnailPromise,
        ]);
        addItem({
          ...base,
          illustrationMode: "ai",
          artworkUrl: printUrl,
          thumbnailUrl,
          ...(anchor.generatedCarImageId ? { generatedCarImageId: anchor.generatedCarImageId } : {}),
        });
      }
    } catch (err) {
      console.error("[upsell] add failed", err);
      setError("Could not add this item. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!variant) return null;

  return (
    <OfferCard
      title={product.name}
      blank={getBlankMockupImage(product.type, color, "front", activeSize)}
      failed={mockup.failed}
      mockupUrl={mockup.url}
      listPrice={listPrice}
      price={bundleUnitPrice(listPrice)}
      badge={`-${BUNDLE_DISCOUNT_PERCENT}%`}
      busy={busy}
      error={error}
      onAdd={add}
      onCustomize={canCustomize ? customize : undefined}
    >
      <OptionSelect label={`${product.name} color`} value={color} options={colors} onChange={setColor} />
      <OptionSelect label={`${product.name} size`} value={activeSize} options={sizes} onChange={setSize} />
    </OfferCard>
  );
}

function BrandTeeAddon({
  offer,
  anchor,
  editing,
  onDone,
}: {
  offer: BrandTeeOffer;
  anchor: CartItem | null;
  editing?: CartItem;
  onDone?: () => void;
}) {
  const { addItem, replaceItem } = useCart();
  const colorNames = Object.keys(offer.sizesByColor);
  const [color, setColor] = useState(() => closestColor(colorNames, editing?.color ?? anchor?.color ?? "Black"));
  const sizes = offer.sizesByColor[color] ?? [];
  const [preferredSize, setSize] = useState(editing?.size ?? anchor?.size ?? "L");
  const size = sizes.includes(preferredSize) ? preferredSize : sizes.includes("L") ? "L" : sizes[0];
  const [teeDesign, setDesign] = useState(
    editing?.teeDesign && BRAND_TEE_DESIGNS.includes(editing.teeDesign) ? editing.teeDesign : BRAND_TEE_DESIGNS[0]
  );
  const [teePosition, setPosition] = useState(
    editing?.teePosition && BRAND_TEE_POSITIONS.includes(editing.teePosition) ? editing.teePosition : BRAND_TEE_POSITIONS[0]
  );
  const printUrl = brandTeePrintPath(color, { teeDesign, teePosition });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mockup = useObjectUrl(
    printUrl ? () => renderMockup("t-shirt", color, size, printUrl) : null,
    [color, printUrl].join("|")
  );

  async function add(mode: "add" | "update" | "new" = "add") {
    if (!mockup.blob || !printUrl) return;
    setBusy(true);
    setError(null);
    try {
      const thumbnailUrl = await uploadAsset("thumbnail", mockup.blob, crypto.randomUUID());
      const item = {
        productId: offer.productId,
        name: BRAND_TEE_NAME,
        type: "t-shirt",
        size,
        color,
        price: offer.price,
        artworkUrl: printUrl,
        artworkSide: "front",
        thumbnailUrl,
        illustrationMode: "ai",
        lineKind: "brand",
        teeDesign,
        teePosition,
      } satisfies Omit<CartItem, "quantity">;
      const replaced = mode === "update" && !!editing?.lineId && replaceItem(editing.lineId, item);
      if (!replaced) addItem(item, mode === "new" ? { newLine: true } : undefined);
      onDone?.();
    } catch (err) {
      console.error("[upsell] brand tee add failed", err);
      setError("Could not add the tee. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <OfferCard
      title={BRAND_TEE_NAME}
      blank={getBlankMockupImage("t-shirt", color, "front", size)}
      failed={mockup.failed}
      mockupUrl={mockup.url}
      price={offer.price}
      listPrice={BRAND_TEE_LIST_PRICE_CENTS}
      badge={`-${BRAND_TEE_DISCOUNT_PERCENT}%`}
      busy={busy}
      error={error}
      onAdd={() => add(editing ? "update" : "add")}
      {...(editing
        ? {
            addLabel: "Update",
            busyLabel: "Saving…",
            secondaryLabel: "Add as new",
            onSecondary: () => add("new"),
            onCancel: onDone,
          }
        : {})}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <OptionSelect label="Motor Element tee design" value={teeDesign} options={BRAND_TEE_DESIGNS} onChange={setDesign} />
        <OptionSelect label="Motor Element tee logo position" value={teePosition} options={BRAND_TEE_POSITIONS} onChange={setPosition} />
        <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(3.5rem,1fr)] gap-1 max-[375px]:grid-cols-1">
          <OptionSelect label="Motor Element tee color" value={color} options={colorNames} onChange={setColor} />
          <OptionSelect label="Motor Element tee size" value={size} options={sizes} onChange={setSize} />
        </div>
      </div>
    </OfferCard>
  );
}

export function BrandTeeEditor({ item, onDone }: { item: CartItem; onDone: () => void }) {
  const [offer, setOffer] = useState<BrandTeeOffer | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    loadCatalog().then((data) => {
      if (active) setOffer(data.brandTee);
    });
    return () => {
      active = false;
    };
  }, []);
  if (offer === undefined) {
    return <p className="font-body text-xs text-muted">Loading options…</p>;
  }
  if (!offer || !offer.sizesByColor[item.color]) {
    return (
      <p className="font-body text-xs text-muted">
        This tee can&apos;t be changed right now. Remove it and add it again from the offer below.
      </p>
    );
  }
  return <BrandTeeAddon offer={offer} anchor={null} editing={item} onDone={onDone} />;
}

export function UpsellOffers({ layout = "drawer" }: { layout?: "drawer" | "page" }) {
  const { items } = useCart();
  const [catalog, setCatalog] = useState<UpsellCatalog | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(sessionStorage.getItem(UPSELL_DISMISS_KEY) === "1");
    let active = true;
    loadCatalog().then((data) => {
      if (active) setCatalog(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const anchor = useMemo(
    () => [...items].reverse().find((item) => designRef(item)) ?? null,
    [items]
  );
  const anchorRef = anchor ? designRef(anchor) : null;

  const bundleProducts = useMemo(() => {
    if (!catalog || !anchor || !anchorRef) return [];
    return catalog.products.filter(
      (product) =>
        product.type !== anchor.type &&
        !items.some(
          (item) =>
            item.lineKind === "bundle" &&
            item.productId === product.id &&
            item.bundleSourceRef === anchorRef
        )
    );
  }, [catalog, anchor, anchorRef, items]);

  const showBrandTee =
    !!catalog?.brandTee && !hasBrandTee(items) && items.some((item) => item.lineKind !== "brand");

  if (dismissed || !catalog || (bundleProducts.length === 0 && !showBrandTee)) return null;

  function dismiss() {
    sessionStorage.setItem(UPSELL_DISMISS_KEY, "1");
    setDismissed(true);
  }

  const wrapper =
    layout === "drawer"
      ? "border-t border-border p-4"
      : "border border-border bg-carbon p-4 sm:p-6";
  const grid = layout === "drawer" ? "flex flex-col gap-3" : "grid gap-3 lg:grid-cols-2";

  return (
    <section aria-label="Complete the set" className={wrapper}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-lg text-white">
            {bundleProducts.length > 0 ? "COMPLETE THE SET" : "MOTOR ELEMENT TEE"}
          </h3>
          <p className="font-body text-xs text-muted">
            {showBrandTee && `Save ${BRAND_TEE_DISCOUNT_PERCENT}% on the Motor Element Tee.`}
            {showBrandTee && bundleProducts.length > 0 && " "}
            {bundleProducts.length > 0 && `Save ${BUNDLE_DISCOUNT_PERCENT}% on gear with your design.`}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="flex shrink-0 items-center gap-1 font-sub text-[10px] font-bold uppercase tracking-widest text-muted transition-colors hover:text-white"
        >
          No thanks
          <X size={12} />
        </button>
      </div>
      <div className={grid}>
        {showBrandTee && catalog.brandTee && (
          <BrandTeeAddon offer={catalog.brandTee} anchor={anchor} />
        )}
        {anchor &&
          bundleProducts.map((product) => (
            <BundleOffer key={`${product.id}-${anchorRef}`} product={product} anchor={anchor} />
          ))}
      </div>
    </section>
  );
}
