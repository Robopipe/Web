import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '@/access'
import { linkField } from '@/fields/link'
import { revalidateGlobal } from '@/hooks/revalidate'

export const Header: GlobalConfig = {
  slug: 'header',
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
      name: 'navItems',
      type: 'array',
      maxRows: 7,
      admin: {
        description:
          'Top-level items. An item with groups opens a submenu on click. Its own link is then not used.',
      },
      fields: [
        linkField(),
        {
          name: 'groups',
          type: 'array',
          maxRows: 3,
          admin: {
            description: 'Submenu columns (issue #70). Leave empty for a plain link.',
            initCollapsed: true,
          },
          fields: [
            { name: 'title', type: 'text', required: true, localized: true },
            { name: 'links', type: 'array', maxRows: 8, fields: [linkField()] },
          ],
        },
      ],
    },
    {
      name: 'secondaryLink',
      type: 'group',
      admin: { description: 'Plain text link before the CTA (e.g. "App login").' },
      fields: [linkField({ required: false })],
    },
    {
      name: 'cta',
      type: 'group',
      admin: { description: 'Highlighted button at the end of the navigation.' },
      fields: [linkField({ required: false })],
    },
  ],
}
