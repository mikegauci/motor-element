import { z } from "zod";

const percent = z.number().int().min(0).max(90);
const text = (max: number) => z.string().trim().min(1).max(max);
const productIds = z.array(z.uuid()).max(30).nullable();

const copy = {
  heading: text(60),
  description: text(200),
  buttonText: text(30),
};

const cartOfferSchema = z.object({ enabled: z.boolean(), percent, ...copy });
const bundleOfferSchema = cartOfferSchema.extend({ productIds });

const postPurchaseOfferSchema = z.object({
  enabled: z.boolean(),
  percent,
  expiryHours: z.number().int().min(1).max(720),
  freeShipping: z.boolean(),
  productIds,
  ...copy,
});

export const offerSettingsSchema = z.object({
  bundle: bundleOfferSchema,
  brandTee: cartOfferSchema,
  confirmation: postPurchaseOfferSchema,
  artwork: postPurchaseOfferSchema.extend({ emailButtonText: text(40) }),
});

export type OfferSettings = z.infer<typeof offerSettingsSchema>;
export type PostPurchaseStage = "confirmation" | "artwork";
export type PostPurchaseOffer = OfferSettings[PostPurchaseStage];
export type CartOfferSettings = Pick<OfferSettings, "bundle" | "brandTee">;

export const OFFER_SETTINGS_TAG = "offer-settings";

export const DEFAULT_OFFER_SETTINGS: OfferSettings = {
  bundle: {
    enabled: true,
    percent: 15,
    productIds: null,
    heading: "COMPLETE THE SET",
    description: "Save {percent}% on gear with your design.",
    buttonText: "Add to cart",
  },
  brandTee: {
    enabled: true,
    percent: 25,
    heading: "MOTOR ELEMENT TEE",
    description: "Save {percent}% on the Motor Element Tee.",
    buttonText: "Add to cart",
  },
  confirmation: {
    enabled: true,
    percent: 15,
    expiryHours: 48,
    freeShipping: false,
    productIds: null,
    heading: "COMPLETE THE SET",
    description: "Save {percent}% on one more item with your design.",
    buttonText: "Checkout",
  },
  artwork: {
    enabled: true,
    percent: 20,
    expiryHours: 48,
    freeShipping: false,
    productIds: null,
    heading: "YOUR ARTWORK IS READY",
    description: "Save {percent}% on one more item with your design.",
    buttonText: "Checkout",
    emailButtonText: "See my matching gear",
  },
};

export function parseOfferSettings(raw: unknown): OfferSettings {
  const parsed = offerSettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_OFFER_SETTINGS;
}

export function fillCopy(template: string, values: { percent: number }) {
  return template.replaceAll("{percent}", String(values.percent));
}

export function discountedPrice(price: number, percent: number) {
  return price - Math.round((price * percent) / 100);
}

export function effectivePercent(offer: { enabled: boolean; percent: number }) {
  return offer.enabled ? offer.percent : 0;
}

export function cartOfferSettings(settings: OfferSettings): CartOfferSettings {
  return { bundle: settings.bundle, brandTee: settings.brandTee };
}

export function bundleAllows(settings: CartOfferSettings, productId: string) {
  const { bundle } = settings;
  return bundle.enabled && (bundle.productIds === null || bundle.productIds.includes(productId));
}
