import { getLocale } from 'next-intl/server'
import React from 'react'

import { Media } from '@/components/Media'
import { DEFAULT_SIZES } from '@/lib/imageSizes'
import type { Locale } from '@/i18n/routing'
import type { VideoEmbedBlock } from '@/payload-types'
import { SectionHeading } from '@/components/ui'
import { youTubeEmbedUrl, youTubeId } from '@/lib/youtube'

import { YouTubePlayer } from './YouTubePlayer'

/** Heading, text and the click-to-load player of one video from the `videos` collection. */
export const VideoEmbedComponent = async ({ video }: VideoEmbedBlock) => {
  if (!video || typeof video === 'number') return null
  const id = youTubeId(video.url)
  if (!id) return null
  const locale = (await getLocale()) as Locale

  // No bottom padding: the next section (the FAQ) brings its own top padding.
  return (
    <section className="container-site pt-12 lg:pt-16">
      <div>
        <SectionHeading heading={video.title} text={video.description} className="mb-8" />
        <YouTubePlayer
          embedUrl={youTubeEmbedUrl(id, locale, video.language)}
          title={video.title}
          playLabel={video.playLabel}
          poster={
            <Media media={video.thumbnail} fill sizes={DEFAULT_SIZES} className="object-cover" />
          }
        />
      </div>
    </section>
  )
}
