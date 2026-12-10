import type { Block } from 'payload'

import { linkField } from '@/fields/link'

/**
 * A content section at the standard container width (issue #69). The text keeps a readable
 * line length because it shares the row with a picture, or the picture spans the container
 * above a card grid. Consecutive sections alternate the picture side with `mediaPosition`.
 * Pictures are localised: a screenshot of the Czech app on the Czech page, the English app
 * on the English page.
 */
export const TextMedia: Block = {
  slug: 'textMedia',
  interfaceName: 'TextMediaBlock',
  labels: { singular: 'Text with media', plural: 'Text with media' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      localized: true,
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
    },
    {
      name: 'links',
      type: 'array',
      maxRows: 2,
      admin: { description: 'Buttons under the text. The first is filled, the second outlined.' },
      fields: [linkField()],
    },
    {
      name: 'media',
      type: 'upload',
      relationTo: 'media',
      localized: true,
      admin: { description: 'Picture for this language. Leave empty for text only.' },
    },
    {
      name: 'mediaMobile',
      type: 'upload',
      relationTo: 'media',
      localized: true,
      admin: {
        description:
          'Optional phone version of a wide picture (a diagram in a column). Shown below 640 px.',
        condition: (_data, siblingData) => siblingData?.mediaPosition === 'wide',
      },
    },
    {
      name: 'mediaPosition',
      type: 'select',
      defaultValue: 'right',
      options: [
        { label: 'Right of the text', value: 'right' },
        { label: 'Left of the text', value: 'left' },
        { label: 'Under the text, container width (diagram)', value: 'wide' },
      ],
      admin: { condition: (_data, siblingData) => Boolean(siblingData?.media) },
    },
    {
      name: 'mediaStyle',
      type: 'select',
      defaultValue: 'window',
      options: [
        { label: 'App window frame (screenshot)', value: 'window' },
        { label: 'Soft shadow', value: 'shadow' },
        { label: 'No frame (illustration, diagram)', value: 'plain' },
      ],
      admin: { condition: (_data, siblingData) => Boolean(siblingData?.media) },
    },
    {
      name: 'itemsStyle',
      type: 'select',
      defaultValue: 'cards',
      options: [
        { label: 'Cards', value: 'cards' },
        { label: 'Numbered steps', value: 'steps' },
      ],
    },
    {
      name: 'items',
      type: 'array',
      maxRows: 6,
      admin: { description: 'Cards or steps under the text, three per row on a wide screen.' },
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          localized: true,
          admin: { description: 'Screenshot for this language (optional).' },
        },
        {
          name: 'title',
          type: 'text',
          required: true,
          localized: true,
        },
        {
          name: 'text',
          type: 'textarea',
          localized: true,
        },
      ],
    },
    {
      name: 'background',
      type: 'select',
      defaultValue: 'white',
      options: [
        { label: 'White', value: 'white' },
        { label: 'Tinted', value: 'tinted' },
      ],
    },
  ],
}
