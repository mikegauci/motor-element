export interface UpsellVariant {
  size: string;
  color: string;
  price: number;
}

export interface UpsellProduct {
  id: string;
  slug: string;
  name: string;
  type: string;
  variants: UpsellVariant[];
}

export interface BrandTeeOffer {
  productId: string;
  price: number;
  sizesByColor: Record<string, string[]>;
}

export interface UpsellCatalog {
  products: UpsellProduct[];
  brandTee: BrandTeeOffer | null;
}
