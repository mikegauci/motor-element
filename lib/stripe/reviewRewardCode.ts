import { randomInt } from "node:crypto";
import { getStripe, Stripe } from "./client";

export const REVIEW_REWARD_PERCENT_OFF = 20;
const REVIEW_REWARD_CODE_DAYS = 60;
const REVIEW_REWARD_PREFIX = "THANKS";
const REVIEW_REWARD_SOURCE = "review_reward";
const COUPON_ID = `me-review-reward-${REVIEW_REWARD_PERCENT_OFF}`;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 3;

function randomCode() {
  let suffix = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    suffix += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `${REVIEW_REWARD_PREFIX}-${suffix}`;
}

async function ensureCoupon(stripe: Stripe) {
  try {
    const coupon = await stripe.coupons.retrieve(COUPON_ID);
    if (coupon.valid) return coupon.id;
    throw new Error(`Coupon ${COUPON_ID} is no longer valid`);
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeError) || error.code !== "resource_missing") throw error;
  }
  try {
    const coupon = await stripe.coupons.create({
      id: COUPON_ID,
      name: `Review thank-you ${REVIEW_REWARD_PERCENT_OFF}%`,
      percent_off: REVIEW_REWARD_PERCENT_OFF,
      duration: "once",
      metadata: { source: REVIEW_REWARD_SOURCE },
    });
    return coupon.id;
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError && error.code === "resource_already_exists") {
      return COUPON_ID;
    }
    throw error;
  }
}

export async function createReviewRewardCode(reviewId: string) {
  const stripe = getStripe();
  const coupon = await ensureCoupon(stripe);
  const expiresAt = new Date(Date.now() + REVIEW_REWARD_CODE_DAYS * 24 * 60 * 60 * 1000);

  for (let attempt = 1; ; attempt += 1) {
    try {
      const promotionCode = await stripe.promotionCodes.create(
        {
          promotion: { type: "coupon", coupon },
          code: randomCode(),
          max_redemptions: 1,
          expires_at: Math.floor(expiresAt.getTime() / 1000),
          metadata: { source: REVIEW_REWARD_SOURCE, review_id: reviewId },
        },
        { idempotencyKey: `review-reward-${reviewId}-${attempt}` }
      );
      return {
        id: promotionCode.id,
        code: promotionCode.code,
        percentOff: REVIEW_REWARD_PERCENT_OFF,
        expiresAt,
      };
    } catch (error) {
      const duplicate =
        error instanceof Stripe.errors.StripeError && /already exists|in use/i.test(error.message);
      if (!duplicate || attempt >= MAX_CODE_ATTEMPTS) throw error;
    }
  }
}

export function isReviewRewardPromotion(promotionCode: Stripe.PromotionCode) {
  return promotionCode.metadata?.source === REVIEW_REWARD_SOURCE;
}
