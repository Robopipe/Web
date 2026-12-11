import type { CollectionConfig } from 'payload'

import { authenticated, nobody } from '@/access'
import { closedAtOnChange, isGoogleAdsLead, type LeadForAds } from '@/lib/googleAds'
import { isBusinessEmail, isTestLead } from '@/lib/leadEmail'
import { REFERRER_MAX_LENGTH, UTM_MAX_LENGTH } from '@/lib/leadSource'

/** Name and message are required for an inquiry. A catalogue request has only the email. */
const requiredForInquiry = (
  value: string | null | undefined,
  { siblingData }: { siblingData: Partial<{ kind?: string | null }> },
): string | true => {
  if (siblingData?.kind === 'catalogue') return true
  return typeof value === 'string' && value.trim() ? true : 'This field is required.'
}

export const Leads: CollectionConfig = {
  slug: 'leads',
  admin: {
    useAsTitle: 'email',
    defaultColumns: [
      'kind',
      'name',
      'email',
      'company',
      'businessEmail',
      'googleAdsExport',
      'status',
      'closedCustomer',
      'createdAt',
    ],
    group: 'Sales',
    description: 'Inquiries from the contact form and catalogue requests (issue #69).',
  },
  access: {
    // Created exclusively via the server action (Local API with overrideAccess),
    // so the public REST/GraphQL surface stays closed.
    create: nobody,
    read: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'kind',
      label: 'Type',
      type: 'select',
      defaultValue: 'inquiry',
      options: [
        { label: 'Inquiry', value: 'inquiry' },
        { label: 'Catalogue', value: 'catalogue' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Inquiry from the contact form, or a catalogue request (issue #69).',
      },
    },
    {
      name: 'name',
      type: 'text',
      validate: requiredForInquiry,
    },
    {
      name: 'email',
      type: 'email',
      required: true,
    },
    {
      name: 'company',
      type: 'text',
    },
    {
      name: 'phone',
      type: 'text',
    },
    {
      name: 'message',
      type: 'textarea',
      validate: requiredForInquiry,
    },
    {
      name: 'industry',
      type: 'select',
      options: [
        { label: 'Food processing', value: 'food' },
        { label: 'Pharma & healthcare', value: 'pharma' },
        { label: 'Retail & e-commerce', value: 'retail' },
        { label: 'Logistics', value: 'logistics' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'tier',
      type: 'text',
      admin: { description: 'Pricing tier the visitor clicked before submitting, if any.' },
    },
    {
      name: 'locale',
      type: 'select',
      options: ['cs', 'en'],
    },
    {
      name: 'sourcePage',
      type: 'text',
      admin: { description: 'Path of the page the form was submitted from.' },
    },
    {
      name: 'attribution',
      type: 'group',
      admin: {
        position: 'sidebar',
        description:
          'Ad click, cookie consent and visitor source at the time of submission. Set by the form, read-only.',
      },
      // Local API with overrideAccess (the form action) still writes.
      access: { create: () => false, update: () => false },
      fields: [
        {
          name: 'consentAnalytics',
          type: 'checkbox',
          defaultValue: false,
          admin: { readOnly: true },
        },
        {
          name: 'consentMarketing',
          type: 'checkbox',
          defaultValue: false,
          admin: { readOnly: true },
        },
        { name: 'gclid', type: 'text', admin: { readOnly: true } },
        { name: 'gbraid', type: 'text', admin: { readOnly: true } },
        { name: 'wbraid', type: 'text', admin: { readOnly: true } },
        {
          name: 'clickedAt',
          type: 'date',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        // Visitor source (issue #61). Cleaned in src/lib/leadSource.ts before the save.
        {
          name: 'utmSource',
          label: 'utm_source',
          type: 'text',
          maxLength: UTM_MAX_LENGTH,
          admin: { readOnly: true },
        },
        {
          name: 'utmMedium',
          label: 'utm_medium',
          type: 'text',
          maxLength: UTM_MAX_LENGTH,
          admin: { readOnly: true },
        },
        {
          name: 'utmCampaign',
          label: 'utm_campaign',
          type: 'text',
          maxLength: UTM_MAX_LENGTH,
          admin: { readOnly: true },
        },
        {
          name: 'utmTerm',
          label: 'utm_term',
          type: 'text',
          maxLength: UTM_MAX_LENGTH,
          admin: { readOnly: true },
        },
        {
          name: 'utmContent',
          label: 'utm_content',
          type: 'text',
          maxLength: UTM_MAX_LENGTH,
          admin: { readOnly: true },
        },
        {
          name: 'referrer',
          type: 'text',
          maxLength: REFERRER_MAX_LENGTH,
          admin: {
            readOnly: true,
            description: 'Page on another site that sent the visitor. Without the query string.',
          },
        },
        {
          name: 'sourceFrom',
          label: 'Source from',
          type: 'select',
          options: [
            { label: 'First landing (cookie rp_source)', value: 'landing' },
            { label: 'Form page', value: 'formPage' },
          ],
          admin: {
            readOnly: true,
            description:
              'First landing needs analytics consent and wins. Without it, the address of the form page.',
          },
        },
        {
          name: 'landedAt',
          label: 'First landing at',
          type: 'date',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
    {
      name: 'newsletterConsent',
      type: 'group',
      admin: {
        position: 'sidebar',
        description: 'Newsletter consent from the catalogue form. Set by the form, read-only.',
      },
      access: { create: () => false, update: () => false },
      fields: [
        { name: 'given', type: 'checkbox', defaultValue: false, admin: { readOnly: true } },
        {
          name: 'givenAt',
          type: 'date',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'text',
          type: 'textarea',
          admin: { readOnly: true, description: 'Exact wording the visitor saw.' },
        },
      ],
    },
    {
      name: 'catalogueSentAt',
      type: 'date',
      access: { create: () => false, update: () => false },
      admin: {
        readOnly: true,
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Empty = the catalogue email was not sent.',
      },
    },
    {
      name: 'businessEmail',
      type: 'checkbox',
      virtual: true,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Email domain is not a public mail service.',
      },
      hooks: { afterRead: [({ data }) => isBusinessEmail(data?.email ?? '')] },
    },
    {
      name: 'testLead',
      type: 'checkbox',
      virtual: true,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'koala42.com, robopipe.io or a name that starts with TEST.',
      },
      hooks: {
        afterRead: [({ data }) => isTestLead({ email: data?.email ?? '', name: data?.name ?? '' })],
      },
    },
    {
      name: 'googleAdsExport',
      type: 'checkbox',
      virtual: true,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description:
          'Goes to Google Ads (last 90 days only). A catalogue request goes only when the catalogue conversion action is set in the site settings.',
      },
      hooks: { afterRead: [({ data }) => (data ? isGoogleAdsLead(data as LeadForAds) : false)] },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      options: [
        { label: 'New', value: 'new' },
        { label: 'Contacted', value: 'contacted' },
        { label: 'Qualified', value: 'qualified' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'closedCustomer',
      type: 'checkbox',
      defaultValue: false,
      label: 'Customer closed',
      admin: {
        position: 'sidebar',
        description:
          'Tick when the lead becomes a customer. A lead with a gclid then goes to Google Ads as a second conversion (issue #43).',
      },
    },
    {
      name: 'closedAt',
      type: 'date',
      label: 'Closed at',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Set automatically on the first tick. Conversion time of the closed-customer conversion.',
      },
      hooks: { beforeChange: [({ value, siblingData }) => closedAtOnChange(value, siblingData)] },
    },
    {
      name: 'closedValue',
      type: 'number',
      label: 'Closed value',
      min: 0,
      admin: {
        position: 'sidebar',
        condition: (_, siblingData) => siblingData?.closedCustomer === true,
        description:
          'Value of the "Uzavreny zakaznik" conversion in the currency from the site settings. Empty = the default value from the site settings (issue #46).',
      },
    },
  ],
  timestamps: true,
}
