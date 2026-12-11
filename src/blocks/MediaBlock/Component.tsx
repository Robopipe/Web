import React from 'react'

import { Media } from '@/components/Media'
import { DEFAULT_SIZES } from '@/lib/imageSizes'
import type { MediaBlockType } from '@/payload-types'

export const MediaBlockComponent: React.FC<MediaBlockType> = ({ media, caption }) => (
  <section className="container-site py-12">
    <figure>
      <Media media={media} size="hero" sizes={DEFAULT_SIZES} className="w-full rounded-lg" />
      {caption && (
        <figcaption className="mt-3 text-center text-sm text-text-60">{caption}</figcaption>
      )}
    </figure>
  </section>
)
