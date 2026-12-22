import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '@/access'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    group: 'Content',
  },
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  upload: {
    focalPoint: true,
    imageSizes: [
      { name: 'thumbnail', width: 400 },
      { name: 'card', width: 768 },
      { name: 'hero', width: 1600 },
      { name: 'og', width: 1200, height: 630, crop: 'center' },
    ],
    mimeTypes: ['image/*', 'application/pdf', 'video/*'],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: 'Alternative text for accessibility and SEO.' },
    },
    // The storage plugin (@payloadcms/storage-gcs 3.97) adds this field only when GCS_BUCKET
    // is set, so the schema depended on the environment: production builds with the bucket,
    // migrations were generated without it, and the deploy of 2026-12-22 failed with
    // "column media._objectkey does not exist" (issue #102). With the field here, the schema
    // is the same with and without the bucket. The plugin replaces it with its own copy.
    {
      name: '_objectKey',
      type: 'text',
      admin: {
        disableBulkEdit: true,
        disableGroupBy: true,
        disableListColumn: true,
        disableListFilter: true,
        hidden: true,
        readOnly: true,
      },
    },
  ],
}
