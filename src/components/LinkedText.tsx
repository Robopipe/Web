import { useLocale } from 'next-intl'
import React from 'react'

import { CMSLink, hrefFor, type LinkData } from '@/components/CMSLink'
import type { Locale } from '@/i18n/routing'
import { splitLinkText } from '@/lib/linkText'

type Props = {
  text: string
  /** Optional link. Its label marks the linked part of the text. */
  link?: LinkData | null
  className?: string
}

/** Text with an optional link on part of it. A link without a target leaves plain text. */
export const LinkedText: React.FC<Props> = ({ text, link, className }) => {
  const locale = useLocale() as Locale
  if (!hrefFor(link, locale)) return <>{text}</>
  const { before, linked, after } = splitLinkText(text, link?.label)
  return (
    <>
      {before}
      <CMSLink link={link} className={className}>
        {linked}
      </CMSLink>
      {after}
    </>
  )
}
