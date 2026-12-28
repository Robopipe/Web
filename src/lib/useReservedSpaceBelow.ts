'use client'

import { type RefObject, useEffect } from 'react'

/** Fixed boxes at the bottom of the screen. Each one has its own CSS variable on <html>. */
export type BottomOverlay = 'cookie-banner' | 'catalogue-cta'

/** The CSS variable that holds the height an overlay covers. styles.css reads it. */
export const reservedSpaceVariable = (overlay: BottomOverlay): string => `--reserved-${overlay}`

const borderBoxHeight = (box: HTMLElement): number => box.getBoundingClientRect().height

/**
 * Reserves the height that a fixed box covers at the bottom of the screen, so the visitor can
 * scroll the footer above the box (issue #106).
 *
 * The hook writes the height to a CSS variable on <html>. The footer ends with a spacer of that
 * height in its own dark colour (`--reserved-bottom` in styles.css), and `scroll-padding-bottom`
 * keeps elements that get focus with Tab above the box. Before #106 the hooks set
 * `padding-bottom` on <body>: the white body then showed as a wide white band below the footer.
 */
export const useReservedSpaceBelow = (
  ref: RefObject<HTMLElement | null>,
  overlay: BottomOverlay,
  active = true,
  measure: (box: HTMLElement) => number = borderBoxHeight,
) => {
  useEffect(() => {
    const box = ref.current
    if (!active || !box) return
    const root = document.documentElement
    const variable = reservedSpaceVariable(overlay)
    const reserve = () => root.style.setProperty(variable, `${measure(box)}px`)
    reserve()
    const observer = new ResizeObserver(reserve)
    observer.observe(box)
    window.addEventListener('resize', reserve)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', reserve)
      root.style.removeProperty(variable)
    }
  }, [ref, overlay, active, measure])
}
