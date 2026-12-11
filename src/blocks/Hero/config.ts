import type { Block } from 'payload'

import { linkField } from '@/fields/link'

export const Hero: Block = {
  slug: 'hero',
  interfaceName: 'HeroBlock',
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      localized: true,
      admin: { description: 'Chip label above the heading.' },
    },
    {
      name: 'heading',
      type: 'text',
      required: true,
      localized: true,
    },
    {
      name: 'text',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'links',
      type: 'array',
      maxRows: 2,
      admin: { description: 'First link renders as the filled CTA, second as outlined.' },
      fields: [linkField()],
    },
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
      localized: true,
      admin: {
        description: 'Looping full-width video below the copy (takes precedence over image).',
      },
    },
    {
      name: 'mobileVideo',
      type: 'upload',
      relationTo: 'media',
      localized: true,
      admin: {
        description:
          'Optional smaller copy of the video for screens up to 767 px (640 px wide, no sound, under 1 MB). Empty: phones get the video above.',
        condition: (_, siblingData) => Boolean(siblingData?.video),
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description:
          'Shown when there is no video. With a video, it is the poster shown until the video plays.',
      },
    },
    {
      name: 'localeImage',
      type: 'upload',
      relationTo: 'media',
      localized: true,
      admin: {
        description:
          'Optional image for this language only, for example an app screenshot with Czech or English text. It replaces the image above. Not used with a video.',
      },
    },
    {
      name: 'imageStyle',
      type: 'select',
      defaultValue: 'cover',
      options: [
        { label: 'Photo in a fixed box (cropped to fill it)', value: 'cover' },
        { label: 'App window frame (whole screenshot)', value: 'window' },
      ],
      admin: {
        description:
          'How the image shows without a video. An SVG always shows whole, without a frame.',
        condition: (_, siblingData) => Boolean(siblingData?.image || siblingData?.localeImage),
      },
    },
    {
      name: 'trust',
      type: 'group',
      admin: {
        description: 'Trust strip under the media (e.g. "Trusted in operations running …").',
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          localized: true,
        },
        {
          name: 'items',
          type: 'array',
          maxRows: 4,
          fields: [
            {
              name: 'text',
              type: 'text',
              required: true,
              localized: true,
            },
          ],
        },
      ],
    },
    {
      name: 'variant',
      type: 'select',
      defaultValue: 'centered',
      options: [
        { label: 'Centered', value: 'centered' },
        { label: 'Split (text + image)', value: 'split' },
      ],
    },
  ],
}
