import { gunzipSync, gzipSync } from 'node:zlib'
import type { PackedCountry } from './brief'
import type { CountryPayload } from './types'

/**
 * Cópia pronta de cada país com igrejas, publicada junto com o site. O banco leva segundos
 * para juntar a Inglaterra; a cópia abre em décimos. O que mudou depois dela vem à parte
 * (`directory_country_changes`), e nada disso faz a página esperar um banco lento.
 */
export interface Snapshot {
  /** A `version` de `directory_countries` no momento da cópia: igual à do banco, nada mudou. País sem igrejas não tem. */
  version?: string
  /** Momento da cópia, com folga: o que mudou no banco depois dele não está aqui. */
  at: string
  /** O país pequeno inteiro, ou o índice do grande. */
  payload: CountryPayload | PackedCountry
}

/** A lista de países, que toda página usa, também tem cópia. */
export const COUNTRIES_FILE = 'paises.json.gz'
/** As jurisdições em todos os países (`lib/abroad.ts`). */
export const PRESENCE_FILE = 'jurisdicoes.json.gz'
export const snapshotFile = (code: string) => `${code}.json.gz`
/** Uma parte das fichas completas de um país grande (`lib/dataset.ts`). */
export const shardFile = (code: string, shard: string) => `${code}/${shard}.json.gz`
/** O `id` de cada igreja do índice de um país grande, na mesma ordem. */
export const idsFile = (code: string) => `${code}/ids.json.gz`
export const pack = (value: unknown) => gzipSync(JSON.stringify(value))
export const unpack = <T>(file: Uint8Array) => JSON.parse(gunzipSync(file).toString('utf8')) as T

/** Quanto uma página espera pelo banco quando já tem uma cópia para mostrar. */
const PATIENCE = 700
/** Depois de um atraso, por este tempo ninguém mais espera: o banco está ocupado. */
const REST = 15_000

/**
 * Dá o dado do banco se ele chegar logo e, se não, a cópia. O que chegar atrasado vai para
 * `keep`, e a próxima página já usa.
 */
export function copyWhenSlow(patience = PATIENCE) {
  let slowUntil = 0
  return async <T>(fresh: Promise<T>, copy: T, keep: (value: T) => void): Promise<T> => {
    let late = false
    const arrived = fresh.then(
      (value) => {
        if (late) keep(value)
        return { value }
      },
      () => null,
    )
    let timer: ReturnType<typeof setTimeout> | undefined
    const first = await Promise.race([arrived, new Promise<null>((done) => (timer = setTimeout(done, Date.now() < slowUntil ? 0 : patience, null)))])
    clearTimeout(timer)
    if (first) return first.value
    late = true
    slowUntil = Date.now() + REST
    return copy
  }
}
