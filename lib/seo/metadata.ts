import type { Metadata } from "next";
import { siteUrl } from "@/lib/email/layout";
import { SITE_NAME } from "./structuredData";

interface ShareImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export const DEFAULT_SHARE_IMAGE: ShareImage = {
  url: "/images/hero-img2.jpg",
  width: 1920,
  height: 1068,
  alt: "Red Honda NSX in a dark parking garage, the kind of car Motor Element illustrates",
};

function absolute(url: string) {
  return url.startsWith("http") ? url : `${siteUrl()}${url}`;
}

export function pageMetadata({
  title,
  description,
  path,
  image = DEFAULT_SHARE_IMAGE,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  image?: ShareImage;
  type?: "website" | "article";
}): Metadata {
  const url = `${siteUrl()}${path === "/" ? "/" : path}`;
  const images = [{ ...image, url: absolute(image.url) }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, type, locale: "en_US", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((item) => item.url) },
  };
}
