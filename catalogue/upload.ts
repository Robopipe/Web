import 'dotenv/config'

import fs from 'node:fs'
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { assertLocalDatabase } from '../src/lib/dbGuard'
import { createRemoteClient, type SeoGeoClient } from '../src/seed/remoteClient'
import { parseSeedArgs } from '../src/seed/seedArgs'

const USAGE = 'Usage: pnpm catalogue:upload [--dry-run] [--production] [--remote=<URL>]'
const LOCALES = ['cs', 'en'] as const

/**
 * Uploads catalogue/dist/robopipe-catalogue-{cs,en}.pdf to Media and sets it as
 * site-settings.catalogue.file for its language (issue #69). The old file stays in Media.
 * Links in emails go through /api/catalogue/{locale}, so they open the new file.
 *
 *   pnpm catalogue:upload                      the local database
 *   pnpm catalogue:upload --remote=<URL>       through the REST API. Account from
 *                                              SEED_REMOTE_EMAIL and SEED_REMOTE_PASSWORD.
 */
const run = async () => {
  const { dryRun, production, remote } = parseSeedArgs(process.argv.slice(2), USAGE)
  const files = LOCALES.map((locale) => ({
    locale,
    file: path.resolve(process.cwd(), 'catalogue/dist', `robopipe-catalogue-${locale}.pdf`),
  }))
  for (const { file } of files) {
    if (!fs.existsSync(file)) throw new Error(`${file} is missing. Run pnpm catalogue:build first.`)
  }

  let client: SeoGeoClient
  let upload: (file: string, alt: string) => Promise<{ id: number }>
  if (remote) {
    const email = process.env.SEED_REMOTE_EMAIL
    const password = process.env.SEED_REMOTE_PASSWORD
    if (!email || !password) {
      throw new Error('--remote needs SEED_REMOTE_EMAIL and SEED_REMOTE_PASSWORD.')
    }
    client = await createRemoteClient({
      baseUrl: remote,
      email,
      password,
      config: await config,
      readOnly: dryRun,
    })
    upload = async (file, alt) =>
      (await client.create({
        collection: 'media',
        data: { alt },
        filePath: file,
      } as Parameters<SeoGeoClient['create']>[0])) as { id: number }
  } else {
    assertLocalDatabase(process.env.DATABASE_URL, production)
    const payload = await getPayload({ config })
    client = payload
    upload = async (file, alt) => {
      const data = fs.readFileSync(file)
      return payload.create({
        collection: 'media',
        data: { alt },
        file: { data, mimetype: 'application/pdf', name: path.basename(file), size: data.length },
        overrideAccess: true,
      })
    }
  }

  for (const { locale, file } of files) {
    const alt = locale === 'cs' ? 'Katalog a ceník Robopipe (PDF)' : 'Robopipe catalogue and price list (PDF)'
    console.log(`${locale}: ${dryRun ? 'would upload' : 'uploading'} ${path.basename(file)}`)
    if (dryRun) continue
    const media = await upload(file, alt)
    const settings = await client.findGlobal({
      slug: 'site-settings',
      locale,
      fallbackLocale: false,
      depth: 0,
    })
    await client.updateGlobal({
      slug: 'site-settings',
      locale,
      depth: 0,
      data: { catalogue: { ...settings.catalogue, file: media.id } },
    })
    console.log(`${locale}: site-settings.catalogue.file = media#${media.id}`)
  }
  process.exit(0)
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
