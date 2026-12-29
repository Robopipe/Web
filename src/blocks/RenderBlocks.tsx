import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { BlogTeaserComponent } from './BlogTeaser/Component'
import { CaseStudyGridComponent } from './CaseStudyGrid/Component'
import { CatalogueFormComponent } from './CatalogueForm/Component'
import { ContactFormComponent } from './ContactForm/Component'
import { ContentComponent } from './Content/Component'
import { CTABannerComponent } from './CTABanner/Component'
import { FAQAccordionComponent } from './FAQAccordion/Component'
import { FeatureGridComponent } from './FeatureGrid/Component'
import { HeroComponent } from './Hero/Component'
import { IndustryCardsComponent } from './IndustryCards/Component'
import { IndustrySectionComponent } from './IndustrySection/Component'
import { LogoCloudComponent } from './LogoCloud/Component'
import { MediaBlockComponent } from './MediaBlock/Component'
import { panelPlan } from './panelPlan'
import { PlanComparisonComponent } from './PlanComparison/Component'
import { PricingTableComponent } from './PricingTable/Component'
import { ProcessStepsComponent } from './ProcessSteps/Component'
import { SplitSectionComponent } from './SplitSection/Component'
import { StatsComponent } from './Stats/Component'
import { TestimonialBarComponent } from './TestimonialBar/Component'
import { TextMediaComponent } from './TextMedia/Component'
import { VideoEmbedComponent } from './VideoEmbed/Component'

type LayoutBlock = NonNullable<Page['layout']>[number]

/* eslint-disable @typescript-eslint/no-explicit-any -- block props are narrowed by blockType */
const components: Record<LayoutBlock['blockType'], React.FC<any>> = {
  hero: HeroComponent,
  featureGrid: FeatureGridComponent,
  content: ContentComponent,
  textMedia: TextMediaComponent,
  mediaBlock: MediaBlockComponent,
  videoEmbed: VideoEmbedComponent,
  stats: StatsComponent,
  logoCloud: LogoCloudComponent,
  testimonialBar: TestimonialBarComponent,
  industryCards: IndustryCardsComponent,
  industrySection: IndustrySectionComponent,
  processSteps: ProcessStepsComponent,
  pricingTable: PricingTableComponent,
  planComparison: PlanComparisonComponent,
  faqAccordion: FAQAccordionComponent,
  splitSection: SplitSectionComponent,
  caseStudyGrid: CaseStudyGridComponent,
  blogTeaser: BlogTeaserComponent,
  ctaBanner: CTABannerComponent,
  contactForm: ContactFormComponent,
  catalogueForm: CatalogueFormComponent,
}

export const RenderBlocks: React.FC<{ blocks: Page['layout'] | null | undefined }> = ({
  blocks,
}) => {
  if (!blocks?.length) return null
  // Panel rule (issue #109 round 3): no two large panels in a row, see panelPlan.
  const plan = panelPlan(blocks)
  return (
    <Fragment>
      {blocks.map((block, i) => {
        const Component = components[block.blockType]
        if (!Component) return null
        const flat = plan[i] === 'flat' ? { flat: true } : {}
        return <Component key={block.id ?? block.blockType} {...block} {...flat} />
      })}
    </Fragment>
  )
}
