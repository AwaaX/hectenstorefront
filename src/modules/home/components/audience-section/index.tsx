import { ReactNode } from "react"
import Image from "next/image"
import { getTranslations } from "next-intl/server"
import { getSiteBrandInformation } from "@lib/data/information"
import { getFacets } from "@lib/data/facets"
import { filterQuery } from "@lib/util/facet-params"
import Reveal from "@modules/common/components/reveal"
import ShopButton from "./shop-button"

const Card = ({
  siteName,
  title,
  text,
  image,
  imagePosition,
  imageSizes = "(min-width: 1024px) 50vw, 100vw",
  overlay,
  reveal,
  children,
}: {
  siteName: string
  title: string
  text: string
  image?: string
  imagePosition?: string
  /** `sizes` for the photo; half width by default */
  imageSizes?: string
  /** Tint over the photo, as on Hecten */
  overlay: string
  /** Scroll-in direction of the card, as on hecten.com */
  reveal: "fade-left" | "fade-right" | "fade-up"
  children: ReactNode
}) => (
  <Reveal animation={reveal} duration={550} className="h-full">
    <div className="relative h-full flex items-center justify-center min-h-[320px] p-5 overflow-hidden bg-[#1f1f1f] text-white text-center">
      {image && (
        <Image
          src={image}
          alt=""
          fill
          sizes={imageSizes}
          className="object-cover"
          style={{ objectPosition: imagePosition }}
        />
      )}
      <div aria-hidden className={`absolute inset-0 ${overlay}`} />
      <div className="relative max-w-[680px]">
        {/* Site name (thin, widely spaced) above the audience title */}
        <p className="pl-[24px] text-[24px] leading-[36px] font-thin tracking-[24px] uppercase">
          {siteName}
        </p>
        <h2 className="mb-[15px] text-[24px] leading-[36px] font-semibold">
          {title}
        </h2>
        <p className="mb-[15px] text-[16px] leading-[24px] font-semibold">
          {text}
        </p>
        {/* The buttons fade up on their own, as on hecten.com */}
        <Reveal animation="fade-up">{children}</Reveal>
      </div>
    </div>
  </Reveal>
)

/**
 * Homepage section 2: men and women cards side by side, kids card below with
 * extra boy / girl shortcuts. Each button opens all products filtered by
 * the "Sexe" filter (men and women include unisex products).
 */
const AudienceSection = async () => {
  const [t, siteBrandInfo, facets] = await Promise.all([
    getTranslations("HomePage.Audience"),
    getSiteBrandInformation(),
    // The filters' names in the shop's language, for the buttons' links (cached)
    getFacets({ limit: 1, offset: 0 }),
  ])
  // Products filtered by the "Sexe" filter: ?gender=girls in English, ?sexe=fille in French
  const sexe = (...choices: string[]) => filterQuery(facets?.facets, "sexe", choices)
  const siteName = siteBrandInfo?.name || "Hecten"

  return (
    // Same side margins as the header and footer
    // overflow-x-clip: the cards slide in from the sides without a scrollbar
    <section className="content-container mb-[10px] font-[system-ui] overflow-x-clip grid lg:grid-cols-2 gap-[10px]">
      <Card
        siteName={siteName}
        title={t("menTitle")}
        text={t("menText")}
        image="/images/home/hecten-men.webp"
        imagePosition="50% 50%"
        reveal="fade-left"
        overlay="opacity-50 bg-[linear-gradient(90deg,rgba(227,104,7,0.5)_0%,rgba(0,0,0,0.5)_100%)]"
      >
        <ShopButton query={sexe("homme", "unisexe")}>{t("menCta")}</ShopButton>
      </Card>
      <Card
        siteName={siteName}
        title={t("womenTitle")}
        text={t("womenText")}
        image="/images/home/hecten-women.webp"
        imagePosition="56% 43%"
        reveal="fade-right"
        overlay="bg-[linear-gradient(90deg,rgba(0,0,0,0.88)_0%,rgba(227,104,7,0.5)_100%)]"
      >
        <ShopButton query={sexe("femme", "unisexe")}>{t("womenCta")}</ShopButton>
      </Card>
      <div className="lg:col-span-2">
        {/* Full-width card: kids running across a field (Unsplash License)
            under the women card's tint */}
        <Card
          siteName={siteName}
          title={t("kidTitle")}
          text={t("kidText")}
          image="/images/home/hecten-kids.webp"
          imagePosition="50% 60%"
          imageSizes="100vw"
          reveal="fade-up"
          overlay="bg-[linear-gradient(90deg,rgba(0,0,0,0.88)_0%,rgba(227,104,7,0.5)_100%)]"
        >
          <div className="flex flex-col items-center gap-y-[10px]">
            <ShopButton query={sexe("enfant")}>{t("kidCta")}</ShopButton>
            <div className="flex flex-wrap justify-center gap-[10px]">
              <ShopButton query={sexe("garcon")}>{t("boyCta")}</ShopButton>
              <ShopButton query={sexe("fille")}>{t("girlCta")}</ShopButton>
            </div>
          </div>
        </Card>
      </div>
    </section>
  )
}

export default AudienceSection
