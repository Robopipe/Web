/**
 * Splits a text for a link that covers only part of it: the first place of `label` in `text`.
 * Without a label, or when the label is not in the text, the link covers the whole text.
 */
export const splitLinkText = (
  text: string,
  label: string | null | undefined,
): { before: string; linked: string; after: string } => {
  const at = label ? text.indexOf(label) : -1
  if (!label || at === -1) return { before: '', linked: text, after: '' }
  return {
    before: text.slice(0, at),
    linked: label,
    after: text.slice(at + label.length),
  }
}
