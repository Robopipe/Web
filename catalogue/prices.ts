/** `--color-*` variables of the `@theme` block in the website stylesheet, without the prefix. */
export const themeColors = (css: string): Record<string, string> => {
  const theme = css.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  const out: Record<string, string> = {}
  for (const [, name, value] of theme.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
    if (value.trim() !== 'initial') out[name] = value.trim()
  }
  return out
}
