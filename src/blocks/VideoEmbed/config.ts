import type { Block, RelationshipFieldSingleValidation } from 'payload'
import { relationship } from 'payload/shared'

/** The default locale of the Payload config. Its video is required. */
const DEFAULT_LOCALE = 'cs'

/** Required in the default locale only. Other locales fall back to it. */
const validateVideo: RelationshipFieldSingleValidation = (value, options) =>
  relationship(value, {
    ...options,
    required: (options.req.locale ?? DEFAULT_LOCALE) === DEFAULT_LOCALE,
  })

/**
 * A YouTube video from the `videos` collection, loaded after a click (issue #22).
 * The video is localized, so a Czech page can show another video than the English one.
 * Another locale may stay empty: Payload then falls back to the Czech video.
 */
export const VideoEmbed: Block = {
  slug: 'videoEmbed',
  interfaceName: 'VideoEmbedBlock',
  fields: [
    {
      name: 'video',
      type: 'relationship',
      relationTo: 'videos',
      localized: true,
      admin: {
        description: 'Empty in English: the English page shows the Czech video.',
      },
      validate: validateVideo,
    },
  ],
}
