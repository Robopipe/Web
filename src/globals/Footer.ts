import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '@/access'
import { linkField } from '@/fields/link'
import { revalidateGlobal } from '@/hooks/revalidate'

export const Footer: GlobalConfig = {
  slug: 'footer',
  admin: { group: 'Site' },
  access: {
    read: anyone,
    update: authenticated,
  },
  hooks: {
    afterChange: [revalidateGlobal],
  },
  fields: [
    {
      name: 'columns',
      type: 'array',
      maxRows: 4,
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          localized: true,
        },
        {
          name: 'links',
          type: 'array',
          fields: [linkField()],
        },
      ],
    },
    {
      name: 'note',
      type: 'textarea',
      localized: true,
      admin: { description: 'Short company blurb shown next to the logo.' },
    },
    {
      name: 'legalLinks',
      type: 'array',
      maxRows: 3,
      admin: { description: 'Links in the bottom bar (e.g. Privacy Policy).' },
      fields: [linkField()],
    },
    {
      name: 'solutionsExtra',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      // getGlobals reads the footer with depth 2. The layout loads only the fields it needs.
      maxDepth: 0,
      admin: {
        description:
          'Pages at the end of the "Solutions" column, after site-settings.solutions. Footer only, not in card blocks (issue #70: production types that left the main menu).',
      },
    },
  ],
}
