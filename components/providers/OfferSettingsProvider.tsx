"use client";

import { createContext, useContext } from "react";
import { cartOfferSettings, DEFAULT_OFFER_SETTINGS, type CartOfferSettings } from "@/lib/offers/settings";

const OfferSettingsContext = createContext<CartOfferSettings>(cartOfferSettings(DEFAULT_OFFER_SETTINGS));

export function OfferSettingsProvider({
  value,
  children,
}: {
  value: CartOfferSettings;
  children: React.ReactNode;
}) {
  return <OfferSettingsContext.Provider value={value}>{children}</OfferSettingsContext.Provider>;
}

export function useCartOffers() {
  return useContext(OfferSettingsContext);
}
