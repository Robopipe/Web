/** Marker in `site-settings.catalogue.emailBody` that the catalogue link replaces. */
export const LINK_MARKER = '{link}'

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

/**
 * Email with the catalogue link (issue #69). The body comes from the admin. `{link}` marks the
 * link, and without the marker the link goes at the end. The HTML version escapes the text,
 * keeps the paragraphs and line breaks and turns the link into an anchor.
 */
export const catalogueEmail = ({
  subject,
  body,
  link,
}: {
  subject: string
  body: string
  link: string
}): { subject: string; text: string; html: string } => {
  const source = body.includes(LINK_MARKER) ? body : `${body.trimEnd()}\n\n${LINK_MARKER}`
  const text = source.replaceAll(LINK_MARKER, link)
  const anchor = `<a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`
  const html = source
    .trim()
    .split(/\n\s*\n/)
    .map(
      (paragraph) =>
        `<p>${paragraph
          .split(LINK_MARKER)
          .map((part) => escapeHtml(part).replaceAll('\n', '<br>'))
          .join(anchor)}</p>`,
    )
    .join('\n')
  return { subject, text, html }
}
