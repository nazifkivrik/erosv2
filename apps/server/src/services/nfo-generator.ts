/**
 * Generates NFO XML files for scenes.
 * Standard format includes title, plot, premiered, studio, performers with thumbs.
 */

import * as fs from 'fs'
import * as path from 'path'
import type { Scene } from '@repo/database'
import type { SceneWithRelations } from '@/repositories/scene-repository'

export interface NfoGeneratorOptions {
  overwrite?: boolean
}

export class NfoGenerator {
  generate(scene: Scene | SceneWithRelations, options: NfoGeneratorOptions = {}): string {
    const { overwrite = false } = options

    if (!scene.folderPath) {
      throw new Error('Scene folder path is required to generate NFO')
    }

    const nfoPath = path.join(scene.folderPath, 'movie.nfo')

    if (fs.existsSync(nfoPath) && !overwrite) {
      return nfoPath
    }

    const xml = this.buildNfoXml(scene)

    const dir = path.dirname(nfoPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    fs.writeFileSync(nfoPath, xml, 'utf-8')

    return nfoPath
  }

  private buildNfoXml(scene: Scene | SceneWithRelations): string {
    const title = this.escapeXml(scene.title)
    const plot = this.escapeXml(scene.description ?? '')
    const premiered = scene.date ?? ''
    const coverUrl = scene.coverUrl ?? ''

    const studio = 'studios' in scene ? (scene as SceneWithRelations).studios[0]?.name : null
    const studioValue = studio ? this.escapeXml(studio) : ''

    const performers = 'performers' in scene ? (scene as SceneWithRelations).performers : []

    let xml = '<?xml version="1.0" encoding="UTF-8" ?>\n'
    xml += '<movie>\n'
    xml += `  <title>${title}</title>\n`
    xml += `  <plot>${plot}</plot>\n`
    xml += '  <lockdata>true</lockdata>\n'

    if (premiered) {
      xml += `  <premiered>${premiered}</premiered>\n`
      const year = premiered.substring(0, 4)
      if (year.length === 4 && !isNaN(Number(year))) {
        xml += `  <year>${year}</year>\n`
      }
    }

    // uniqueid tags from externalIds
    const externalIds = (scene as { externalIds?: Record<string, string> | null }).externalIds
    if (externalIds) {
      for (const [provider, id] of Object.entries(externalIds)) {
        if (id) {
          xml += `  <uniqueid type="${this.escapeXml(provider)}">${this.escapeXml(id)}</uniqueid>\n`
        }
      }
    }

    // Remote cover URL thumb
    if (coverUrl) {
      xml += `  <thumb aspect="poster">${this.escapeXml(coverUrl)}</thumb>\n`
    }

    // Local poster thumb if downloaded
    if (scene.folderPath) {
      const localPosterPath = path.join(scene.folderPath, 'folder.jpg')
      if (fs.existsSync(localPosterPath)) {
        xml += `  <thumb aspect="poster" preview="folder.jpg">folder.jpg</thumb>\n`
      }
    }

    // <!-- <genre> tags not available from current data -->

    if (studioValue) {
      xml += `  <studio>${studioValue}</studio>\n`
    }

    for (const performer of performers) {
      const name = this.escapeXml(performer.name)
      const thumb = performer.imageUrl ? this.escapeXml(performer.imageUrl) : ''
      xml += `  <actor>\n`
      xml += `    <name>${name}</name>\n`
      if (thumb) {
        xml += `    <thumb>${thumb}</thumb>\n`
      }
      xml += `  </actor>\n`
    }

    xml += '</movie>\n'

    return xml
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  getNfoPath(folderPath: string): string {
    return path.join(folderPath, 'movie.nfo')
  }

  nfoExists(folderPath: string): boolean {
    const nfoPath = this.getNfoPath(folderPath)
    return fs.existsSync(nfoPath)
  }

  async readNfo(folderPath: string): Promise<string | null> {
    const nfoPath = this.getNfoPath(folderPath)
    if (!fs.existsSync(nfoPath)) {
      return null
    }
    return fs.readFileSync(nfoPath, 'utf-8')
  }
}