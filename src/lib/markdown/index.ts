import { locales, type Locale } from '@/i18n/routing'

import { getIndexableDocs } from '../indexable'
import { sectionPaths, pathFor } from '../paths'
import {
  getCaseStudies,
  getCaseStudyBySlug,
  getGlobals,
  getPageBySlug,
  getPosts,
  getPostBySlug,
  getPricing,
  getSolutionPages,
} from '../queries'
import {
  blogIndexMarkdown,
  caseStudiesIndexMarkdown,
  caseStudyMarkdown,
  pageMarkdown,
  postMarkdown,
  type ListItem,
  type MarkdownData,
} from './render'

const ALL = 1000

const postItems = async (locale: Locale, limit: number): Promise<ListItem[]> =>
  (await getPosts(locale, { limit })).docs.flatMap((post) =>
    post.slug
      ? [{ title: post.title, path: pathFor('posts', post.slug, locale), text: post.excerpt }]
      : [],
  )

const caseStudyItems = async (locale: Locale, limit: number): Promise<ListItem[]> =>
  (await getCaseStudies(locale, limit)).docs.flatMap((item) =>
    item.slug
      ? [
          {
            title: item.title,
            path: pathFor('case-studies', item.slug, locale),
            text: item.excerpt,
          },
        ]
      : [],
  )

const solutionItems = async (locale: Locale): Promise<ListItem[]> =>
  (await getSolutionPages(locale)).map((page) => ({
    title: page.title,
    path: page.path,
    text: page.description,
  }))

const dataFor = (locale: Locale): MarkdownData => ({
  locale,
  posts: (limit) => postItems(locale, limit),
  caseStudies: (limit) => caseStudyItems(locale, limit),
  solutionPages: () => solutionItems(locale),
  pricingTiers: async () => (await getPricing(locale, { depth: 1 }))?.tiers ?? null,
  memberships: async () => (await getGlobals(locale)).settings.memberships ?? [],
  settings: async () => (await getGlobals(locale)).settings,
})

/** Last path segment: the slug of a page, post or case study. */
const slugOf = (path: string, locale: Locale) =>
  path === `/${locale}` ? 'home' : (path.split('/').at(-1) ?? '')

/**
 * Markdown of the public page at `path` (`/cs/cenik`), or null for a 404.
 * Only paths in the sitemap have a markdown version: published, with a slug in
 * the locale and without noindex (the same list as the sitemap and /llms.txt).
 */
export const markdownForPath = async (path: string): Promise<string | null> => {
  const locale = locales.find((loc) => path === `/${loc}` || path.startsWith(`/${loc}/`))
  if (!locale) return null

  if (path === sectionPaths('/blog')[locale]) {
    return blogIndexMarkdown(await postItems(locale, ALL), locale)
  }
  if (path === sectionPaths('/case-studies')[locale]) {
    const [items, solutions] = await Promise.all([
      caseStudyItems(locale, ALL),
      solutionItems(locale),
    ])
    return caseStudiesIndexMarkdown(items, solutions, locale)
  }

  const docs = await getIndexableDocs()
  const doc = docs.find((entry) => entry.locales[locale]?.path === path)
  if (!doc) return null
  const slug = slugOf(path, locale)

  switch (doc.collection) {
    case 'pages': {
      const page = await getPageBySlug(slug, locale)
      return page ? pageMarkdown(page, dataFor(locale)) : null
    }
    case 'posts': {
      const post = await getPostBySlug(slug, locale)
      return post ? postMarkdown(post, locale) : null
    }
    case 'case-studies': {
      const caseStudy = await getCaseStudyBySlug(slug, locale)
      return caseStudy ? caseStudyMarkdown(caseStudy, locale) : null
    }
  }
}
