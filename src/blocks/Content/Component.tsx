import React from 'react'

import { RichText } from '@/components/RichText'
import type { ContentBlock } from '@/payload-types'

/**
 * Every content section uses the full container width (Filip 11. 12., issue #69).
 * The `width` field stays in the schema for old documents, but it no longer narrows the text.
 * Its h2 headings are section headings: centred in a narrower column, as on the home page.
 */
export const ContentComponent: React.FC<ContentBlock> = ({ content }) => (
  <section className="container-site py-12 lg:py-16">
    <RichText data={content} sectionHeadings />
  </section>
)
