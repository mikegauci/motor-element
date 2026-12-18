"use client";

import { useState } from "react";
import { OfferPanel } from "@/components/shop/OfferPanel";
import { recommendations, type Stage } from "@/lib/offers/rules";
import type { UpsellProduct } from "@/types/upsell";

export function OfferPreview({ products, expires }: { products: UpsellProduct[]; expires: number }) {
  const [stage, setStage] = useState<Stage>("confirmation");
  const [type, setType] = useState("t-shirt");
  const [quick, setQuick] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [version, setVersion] = useState(0);
  const options = recommendations(products, [type], type, "US");
  const style = "ml-2 min-h-11 border border-border bg-obsidian px-3 text-white";
  return (
    <>
      <div className="flex flex-wrap items-center gap-4 border-y border-border py-4 text-sm">
        <label>
          View
          <select className={style} value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
            <option value="confirmation">Order confirmation</option>
            <option value="artwork">Artwork ready</option>
          </select>
        </label>
        <label>
          Ordered
          <select className={style} value={type} onChange={(e) => setType(e.target.value)}>
            {["t-shirt", "hoodie", "poster", "canvas", "mug"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={quick} onChange={(e) => setQuick(e.target.checked)} /> Saved
          card
        </label>
        <label>
          <input type="checkbox" checked={mobile} onChange={(e) => setMobile(e.target.checked)} /> Mobile
          width
        </label>
        <button className="min-h-11 underline" onClick={() => setVersion((n) => n + 1)}>
          Reset preview
        </button>
      </div>
      <div
        className={
          "mx-auto mt-6 bg-black px-6 py-10 text-center " + (mobile ? "max-w-[390px]" : "max-w-2xl")
        }
      >
        {stage === "confirmation" ? (
          <>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ignition/20 text-3xl">
              ✓
            </div>
            <h2 className="mt-6 text-3xl font-bold text-white">ORDER CONFIRMED</h2>
            <p className="mt-4 text-sm text-muted">
              Thank you for your purchase. We’ll send updates to alex@example.com.
            </p>
            <p className="mt-2 font-mono text-xs text-muted">Order #1042</p>
          </>
        ) : (
          <h2 className="text-3xl font-bold text-white">YOUR MATCHING GEAR</h2>
        )}
        {options.length ? (
          <OfferPanel
            key={[type, stage, quick, version].join("/")}
            stage={stage}
            products={options}
            size="L"
            color="Black"
            source="/images/gallery/builds/nsx-after.jpg"
            expires={expires}
            card={quick ? { last4: "4242", destination: "Sample Street, Austin, TX" } : undefined}
          />
        ) : (
          <p className="p-8">No matching products available in the catalogue.</p>
        )}
        {stage === "confirmation" && (
          <div className="mt-12 border border-border bg-obsidian p-6 text-left">
            <h3 className="text-xl font-bold">ORDER DETAILS</h3>
            <p className="mt-4 capitalize">Custom {type} · Qty 1</p>
          </div>
        )}
      </div>
    </>
  );
}
