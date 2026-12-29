import { gunzipSync, gzipSync } from 'node:zlib'
import type { CountryPayload } from './types'

/**
 * Cópia pronta de um país grande, publicada junto com o site. O banco leva mais de um
 * segundo para juntar os Estados Unidos; a cópia abre em menos de um décimo disso e só
 * vale enquanto a versão do banco for a mesma (`directory.country_version`).
 */
export interface Snapshot {
  version: string
  /** Traz também os perfis que ainda não foram conferidos, como a prévia mostra. */
  drafts: boolean
  payload: CountryPayload
}

export const snapshotFile = (code: string) => `${code}.json.gz`
export const packSnapshot = (snapshot: Snapshot) => gzipSync(JSON.stringify(snapshot))
export const unpackSnapshot = (file: Uint8Array) => JSON.parse(gunzipSync(file).toString('utf8')) as Snapshot
