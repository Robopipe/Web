import type { Block } from 'payload'

/** Catalogue and price list form (issue #69). Hidden while the language has no catalogue PDF. */
export const CatalogueForm: Block = {
  slug: 'catalogueForm',
  interfaceName: 'CatalogueFormBlock',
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
      admin: { description: 'Short text above the form.' },
    },
  ],
}
