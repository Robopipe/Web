import type { Block } from 'payload'

import { linkField } from '@/fields/link'

/**
 * Plan comparison table: tier columns + grouped feature rows.
 * Cell values: "✓" renders as a check, "—" or empty as a dash, anything else as text.
 */
export const PlanComparison: Block = {
  slug: 'planComparison',
  interfaceName: 'PlanComparisonBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
      localized: true,
    },
    {
      name: 'text',
      type: 'textarea',
      localized: true,
      admin: { description: 'Short text under the heading. Line breaks stay.' },
    },
    {
      name: 'isVariantComparison',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Comparison of the two inspection variants (issue #69). /llms.txt and the catalogue PDF read the first such block on the pricing page.',
      },
    },
    {
      name: 'columns',
      type: 'array',
      required: true,
      minRows: 2,
      maxRows: 4,
      admin: { description: 'Tier names, in column order.' },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          localized: true,
        },
      ],
    },
    {
      name: 'groups',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          localized: true,
          admin: { description: 'Group header, e.g. "Inspection".' },
        },
        {
          name: 'addon',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            description:
              'Add-on: a separate block under the table, e.g. "Robopipe Vision add-on" (issue #86), as in the catalogue PDF.',
          },
        },
        {
          name: 'rows',
          type: 'array',
          required: true,
          minRows: 1,
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
              localized: true,
            },
            linkField({
              required: false,
              description: 'Optional. The link covers the first place of its label in the text, or the whole text when the label is not in it.',
            }),
            {
              name: 'note',
              type: 'text',
              localized: true,
              admin: { description: 'Optional. Small text under the label.' },
            },
            {
              name: 'values',
              type: 'array',
              required: true,
              admin: { description: 'One value per tier column: "✓", "—", or text like "5 / month".' },
              fields: [
                {
                  name: 'value',
                  type: 'text',
                  localized: true,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
