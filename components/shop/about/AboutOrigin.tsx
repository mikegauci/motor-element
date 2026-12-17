import { Suspense } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { getEtsyRating } from "@/lib/etsy/rating";
import { SOCIAL_LINKS } from "@/lib/shop/siteInfo";
import { Container } from "@/components/ui/Container";
import { SectionWrapper } from "@/components/shop/SectionWrapper";
import { SectionHeading } from "@/components/shop/SectionHeading";
import type { ContentData } from "@/lib/content/schemas";

export function AboutOrigin({ content }: { content: ContentData<"about"> }) {
  const paragraphs = content.originBody
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <SectionWrapper id="origin" bg="void">
      <Container size="narrow" className="animate-about-fade-up">
        <SectionHeading
          eyebrow={content.originEyebrow}
          title={content.originTitle}
        />
        <div className="space-y-6 text-base leading-relaxed text-muted">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        <Suspense fallback={null}>
          <EtsyReviewsLink />
        </Suspense>
      </Container>
    </SectionWrapper>
  );
}

async function EtsyReviewsLink() {
  const rating = await getEtsyRating();
  return (
    <a
      href={`${SOCIAL_LINKS.etsy}#reviews`}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-white"
    >
      {rating && (
        <>
          <Star size={16} className="fill-ignition text-ignition" aria-hidden="true" />
          <span className="font-semibold text-white">{rating.average.toFixed(2)}/5</span>
        </>
      )}
      <span className="underline underline-offset-4">
        {rating ? `${rating.count.toLocaleString("en-GB")} review${rating.count === 1 ? "" : "s"}` : "Read reviews"} on Etsy
      </span>
      <ArrowUpRight size={16} aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
