import { runContentScript } from './contentCli'
import { applyPageImages, parsePageImagesArgs } from './pageImages'

/**
 * CLI for the hero image from the card and the focal points (issue #69, round 2 points 15
 * and 16). Flags: see runContentScript. The script publishes the pages.
 */
runContentScript(parsePageImagesArgs, applyPageImages)
