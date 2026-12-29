import { gunzipSync, gzipSync } from 'node:zlib'
import type { CountryPayload } from './types'

/**
 * Cópia pronta de cada país com igrejas, publicada junto com o site. O banco leva segundos
 * para juntar a Inglaterra; a cópia abre em décimos. O que mudou depois dela vem à parte
 * (`directory_country_changes`), e nada disso faz a página esperar um banco lento.
 */
export interface Snapshot {
  /** `directory.country_version` no momento da cópia: igual à do banco, nada mudou. */
  version: string
  /** Momento da cópia, com folga: o que mudou no banco depois dele não está aqui. */
  at: string
  payload: CountryPayload
}

/** O país lido do banco com só as igrejas que mudaram; `gone` traz o `id` das que saíram do ar. */
export type CountryChanges = CountryPayload & { gone: string[] }

/** A lista de países, que toda página usa, também tem cópia. */
export const COUNTRIES_FILE = 'paises.json.gz'
export const snapshotFile = (code: string) => `${code}.json.gz`
export const pack = (value: unknown) => gzipSync(JSON.stringify(value))
export const unpack = <T>(file: Uint8Array) => JSON.parse(gunzipSync(file).toString('utf8')) as T

export function applyChanges(copy: CountryPayload, { gone, ...now }: CountryChanges): CountryPayload {
  const replaced = new Set([...gone, ...now.churches.map(({ id }) => id)])
  return { ...now, churches: [...copy.churches.filter(({ id }) => !replaced.has(id!)), ...now.churches] }
}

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
