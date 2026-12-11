import type { GlobalConfig } from 'payload'

import { anyone, authenticated } from '@/access'
import { revalidateGlobal } from '@/hooks/revalidate'

/**
 * Sections that every case study shows after its own story, before the FAQ and the inquiry form
 * (Filip 11. 12. 2026): how the cooperation works, what is on the line, data and images, related
 * task pages. One copy for all case studies, not four.
 */
export const CaseStudyCommon: GlobalConfig = {
  slug: 'case-study-common',
  label: 'Case study shared sections',
  admin: {
    group: 'Content',
    description: 'Shown on every case study, between its own sections and the FAQ.',
  },
  access: {
    read: anyone,
    update: authenticated,
  },
  hooks: {
    afterChange: [revalidateGlobal],
  },
  fields: [
    {
      name: 'sections',
      type: 'array',
      localized: true,
      maxRows: 3,
      admin: { description: 'Short sections, shown as cards side by side.' },
      fields: [
        { name: 'heading', type: 'text', required: true },
        { name: 'text', type: 'textarea', required: true },
      ],
    },
    {
      name: 'relatedHeading',
      type: 'text',
      localized: true,
    },
    {
      name: 'relatedPages',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      maxDepth: 0,
      admin: { description: 'Task pages shown as cards under the related heading.' },
    },
  ],
}
