import type { CollectionConfig } from 'payload'

import { authenticated } from '@/access'

/**
 * Applied content migrations (issue #81). The runner src/content-migrations/run.ts writes one
 * document per migration after it ran. Nobody edits this list by hand: the API is read only, the
 * runner uses the local API with access control off.
 */
export const ContentMigrations: CollectionConfig = {
  slug: 'content-migrations',
  admin: {
    useAsTitle: 'name',
    group: 'System',
    hidden: true,
    description: 'Content migrations that already ran on this database.',
  },
  access: {
    read: authenticated,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'name', type: 'text', required: true, unique: true, index: true },
    { name: 'log', type: 'textarea' },
  ],
}
