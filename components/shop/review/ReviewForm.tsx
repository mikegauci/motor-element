"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ImagePlus, Star, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

const inputClass =
  "w-full border border-border bg-carbon px-4 py-3 text-base text-white placeholder:text-muted/70 outline-none transition-colors focus:border-ignition md:text-sm";
const labelClass = "mb-2 block font-sub text-xs font-bold uppercase tracking-widest text-muted";
const MAX_BODY = 1000;
const MAX_NAME = 40;
const MAX_PHOTO_EDGE = 1600;
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const RATING_LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

interface RewardCode {
  code: string;
  percentOff: number;
  expiresAt: string;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new Error("Could not read that photo.");
  return blob;
}

export function ReviewForm({
  token,
  defaultName,
  rewardPercentOff,
}: {
  token: string;
  defaultName: string;
  rewardPercentOff: number;
}) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState(defaultName);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [reward, setReward] = useState<RewardCode | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status !== "sent" || !successRef.current) return;
    successRef.current.focus({ preventScroll: true });
    successRef.current.scrollIntoView({ block: "center" });
  }, [status]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function choosePhoto(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setError("Photos must be JPEG, PNG or WebP.");
      return;
    }
    try {
      const shrunk = await shrinkPhoto(file);
      if (shrunk.size > MAX_PHOTO_BYTES) throw new Error("That photo is too large. Try another one.");
      setPhoto(shrunk);
      setPreview(URL.createObjectURL(shrunk));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that photo.");
    }
  }

  function removePhoto() {
    setPhoto(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating < 1) return setError("Choose a star rating.");
    if (!body.trim()) return setError("Write a few words about your order.");
    if (!name.trim()) return setError("Add the name to show with your review.");
    setStatus("sending");
    setError(null);
    const form = new FormData();
    form.set("token", token);
    form.set("rating", String(rating));
    form.set("body", body);
    form.set("name", name);
    if (photo) form.set("photo", photo, "photo.jpg");
    try {
      const response = await fetch("/api/reviews", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        reason?: string;
        code?: RewardCode | null;
      };
      if (!response.ok) {
        if (data.reason === "already_reviewed") {
          setStatus("sent");
          return;
        }
        throw new Error(data.error || "We couldn't save your review. Please try again.");
      }
      setReward(data.code ?? null);
      setStatus("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't save your review. Please try again.");
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="border border-border bg-obsidian p-8 text-center outline-none"
      >
        <CheckCircle2 className="mx-auto text-ignition" size={40} aria-hidden />
        <p className="mt-4 font-heading text-3xl text-white">THANK YOU</p>
        <p className="mt-2 text-sm text-muted">
          We read every review. Yours will appear on the site once we&apos;ve checked it.
        </p>
        {reward && (
          <div className="mt-8">
            <p className="text-sm text-white">
              Here&apos;s {reward.percentOff}% off your next order. We&apos;ve emailed it to you too.
            </p>
            <p className="mt-4 inline-block border-2 border-dashed border-ignition px-5 py-3 font-mono text-xl font-bold tracking-[0.12em] text-white">
              {reward.code}
            </p>
            <p className="mt-3 text-xs text-muted">
              Single use, until {DATE_FORMAT.format(new Date(reward.expiresAt))}. Can&apos;t be combined with
              other codes.
            </p>
            <Link href={`/products?code=${encodeURIComponent(reward.code)}`} className="mt-6 inline-block">
              <Button>Shop with my code</Button>
            </Link>
          </div>
        )}
      </div>
    );
  }

  const shown = hovered || rating;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <fieldset>
        <legend className={labelClass}>Your rating</legend>
        <div className="flex items-center gap-1" role="radiogroup" onMouseLeave={() => setHovered(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHovered(value)}
              className="p-1 outline-none focus-visible:ring-2 focus-visible:ring-ignition"
            >
              <Star
                size={34}
                aria-hidden
                className={value <= shown ? "fill-ignition text-ignition" : "text-border"}
              />
            </button>
          ))}
          <span className="ml-3 font-sub text-sm uppercase tracking-widest text-white">
            {RATING_LABELS[shown]}
          </span>
        </div>
      </fieldset>

      <div>
        <label htmlFor="review-body" className={labelClass}>
          Your review
        </label>
        <textarea
          id="review-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={5}
          maxLength={MAX_BODY}
          placeholder="How does it look in person? How was the print, fit and delivery?"
          className={`${inputClass} resize-y`}
        />
        <p className="mt-1 text-right text-xs text-muted">
          {body.length}/{MAX_BODY}
        </p>
      </div>

      <div>
        <label htmlFor="review-name" className={labelClass}>
          Name shown with your review
        </label>
        <input
          id="review-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME}
          autoComplete="given-name"
          className={inputClass}
        />
      </div>

      <div>
        <span className={labelClass}>
          Photo <span className="ml-2 font-body normal-case tracking-normal text-muted/70">optional</span>
        </span>
        {preview ? (
          <div className="relative inline-block">
            <Image
              src={preview}
              alt="Your photo"
              width={160}
              height={160}
              unoptimized
              className="h-40 w-40 border border-border object-cover"
            />
            <button
              type="button"
              onClick={removePhoto}
              aria-label="Remove photo"
              className="absolute right-1 top-1 bg-void/80 p-1 text-white hover:text-ignition"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center gap-3 border border-dashed border-border px-4 py-4 text-sm text-muted transition-colors hover:border-ignition hover:text-white">
            <ImagePlus size={20} aria-hidden />
            Add a photo of your order (JPEG, PNG or WebP)
            <input
              ref={fileRef}
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              onChange={(event) => choosePhoto(event.target.files?.[0])}
            />
          </label>
        )}
        <p className="mt-2 text-xs text-muted">Photos may be shown with your review on our site.</p>
      </div>

      {error && (
        <p role="alert" className="border border-redline/40 bg-redline/10 px-4 py-3 text-sm text-redline">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send review"}
      </Button>

      <p className="text-xs leading-relaxed text-muted">
        For any honest review, whatever the rating, we&apos;ll send you a {rewardPercentOff}% off code for your
        next order. We check reviews before they appear on the site, and published reviews mention the
        thank-you code. Your email address is never shown.
      </p>
    </form>
  );
}
