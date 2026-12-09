import type { Field, GlobalConfig } from 'payload'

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
            {
              name: 'links',
              type: 'array',
              maxRows: 8,
              fields: [
                linkField(),
                {
                  name: 'anchor',
                  type: 'text',
                  admin: {
                    description:
                      'Optional section id on the internal page, without "#" (e.g. "food" → /obory#food).',
                  },
                },
                {
                  name: 'image',
                  type: 'upload',
                  relationTo: 'media',
                  admin: {
                    description:
                      'Optional. A group whose links have images shows them as cards (e.g. industries).',
                  },
                },
              ],
            },
          ],
        },
        {
          ...linkField({ name: 'moreLink', required: false }),
          admin: {
            description: 'Optional link at the bottom of the submenu (e.g. "Všechny obory").',
            condition: (_data, siblingData) => (siblingData?.groups?.length ?? 0) > 0,
          },
        } as Field,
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
