import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import React from 'react'

import { JsonLd } from '@/components/JsonLd'
import { NewsletterForm } from '@/components/NewsletterForm'
import { PageEnding } from '@/components/PageEnding'
import { PostCard } from '@/components/PostCard'
import { Chip } from '@/components/ui'
import type { Locale } from '@/i18n/routing'
import { blogPagePath } from '@/lib/blogPages'
import { breadcrumbLd } from '@/lib/jsonLd'
import type { getPosts } from '@/lib/queries'

type Props = {
  locale: Locale
  page: number
  posts: Awaited<ReturnType<typeof getPosts>>
}

/**
 * Pagination as the segmented switch of ui.com (f4, issue #109 round 2): a grey strip, the
 * current page is the white pill. The site has no other tab or variant switch.
 */
const paginationLinkClasses = 'seg-item'

/** One page of the blog listing: /blog and /blog/page/<n> (issue #40). */
export const BlogListing = async ({ locale, page, posts }: Props) => {
  const t = await getTranslations({ locale, namespace: 'blog' })
  const tNewsletter = await getTranslations({ locale, namespace: 'newsletter' })
  const tPagination = await getTranslations({ locale, namespace: 'pagination' })
  const tCommon = await getTranslations({ locale, namespace: 'common' })

  // The newest post leads as the featured card on the first page.
  const [featured, ...rest] = page === 1 ? posts.docs : [null, ...posts.docs]

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: tCommon('home'), path: `/${locale}` },
            { name: t('title'), path: `/${locale}/blog` },
          ]),
        ]}
      />
      <div className="container-site pt-16 pb-16 lg:pt-20">
        <header className="mx-auto mb-12 flex max-w-2xl flex-col items-center gap-5 text-center">
          <Chip>{t('title')}</Chip>
          <h1>{t('headline')}</h1>
          <p className="max-w-xl text-lg leading-8 text-text-60 lg:text-xl">{t('description')}</p>
        </header>

        {posts.docs.length ? (
          <div className="flex flex-col gap-5">
            {featured && <PostCard post={featured} variant="featured" />}
            {rest.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map(
                  (post) => post && <PostCard key={post.id} post={post} headingLevel="h2" />,
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-text-60">{t('noPosts')}</p>
        )}

        {posts.totalPages > 1 && (
          <nav className="mt-12 flex justify-center" aria-label="Pagination">
            <div className="seg">
              {posts.hasPrevPage && (
                <Link href={blogPagePath(locale, page - 1)} className={paginationLinkClasses}>
                  ← {tPagination('previous')}
                </Link>
              )}
              <span className="seg-item" aria-current="page">
                {tPagination('page', { page, total: posts.totalPages })}
              </span>
              {posts.hasNextPage && (
                <Link href={blogPagePath(locale, page + 1)} className={paginationLinkClasses}>
                  {tPagination('next')} →
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>

      {/* Light newsletter strip: the dark footer comes only after the page ending. */}
      <section className="border-t border-border-12 bg-surface-3" data-testid="blog-newsletter">
        <div className="container-site flex flex-col items-center gap-5 py-14 text-center lg:py-16">
          <h2 className="max-w-2xl">{tNewsletter('heading')}</h2>
          <p className="max-w-md text-base text-text-60">{tNewsletter('text')}</p>
          <NewsletterForm />
        </div>
      </section>

      <PageEnding />
    </>
  )
}
