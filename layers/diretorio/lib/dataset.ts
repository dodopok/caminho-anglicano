import { briefChurch, briefPayload, hasManyChurches, packCountry, unpackCountry, type PackedCountry } from './brief'
import { slugify } from './normalize'
import type { Church, CountryPayload } from './types'

/**
 * Um país como o site o guarda e lê. O país pequeno é um arquivo só, com tudo. O grande
 * (`lib/brief.ts`) é dividido: um índice com todas as igrejas resumidas, que basta para a
 * busca, o mapa e para saber o que cada página mostra, e as fichas completas num arquivo
 * por estado ou condado. Mostrar uma igreja da Inglaterra lê o índice e o condado dela, e
 * não as 15 mil.
 */
export interface CountryParts {
  /** O que vai para o aparelho e o que o servidor tem sempre à mão. */
  index: CountryPayload | PackedCountry
  /** Fichas completas por parte; vazio no país pequeno, que já tem tudo no índice. */
  shards: Map<string, Church[]>
}

/** Igreja sem estado nem condado. */
const NO_REGION = '_'

/** Nome do arquivo da parte onde a igreja está: o estado ou o condado, sem acento nem espaço. */
export const shardOf = ({ region }: Pick<Church, 'region'>) => (region && slugify(region)) || NO_REGION

export function splitCountry(payload: CountryPayload): CountryParts {
  const shards = new Map<string, Church[]>()
  if (!hasManyChurches(payload)) return { index: payload, shards }
  for (const church of payload.churches) {
    const key = shardOf(church)
    const shard = shards.get(key)
    if (shard) shard.push(church)
    else shards.set(key, [church])
  }
  return { index: packCountry(briefPayload(payload)), shards }
}

/** Quantas partes ficam na memória: as páginas pedidas em seguida costumam ser vizinhas. */
const KEPT_SHARDS = 6

export interface StoredCountry {
  /** O país com todas as igrejas: completas no país pequeno, resumidas (`brief`) no grande. */
  payload: CountryPayload
  /** O mesmo, como viaja até o aparelho. */
  wire: () => CountryPayload | PackedCountry
  /** As mesmas igrejas, na mesma ordem, com tudo o que a ficha tem. */
  complete: (churches: Church[]) => Promise<Church[]>
}

const whole = (payload: CountryPayload): StoredCountry => ({ payload, wire: () => payload, complete: async (churches) => churches })

/** Abre um país a partir do índice; `read` busca uma parte quando alguma página precisa dela. */
export function openCountry(index: CountryPayload | PackedCountry, read: (shard: string) => Promise<Church[]>): StoredCountry {
  const payload = unpackCountry(index)
  if (!payload.brief) return whole(payload)

  const kept = new Map<string, Promise<Map<string, Church>>>()
  const shard = (key: string) => {
    let loading = kept.get(key)
    if (loading) kept.delete(key)
    else {
      const fresh = read(key).then((churches) => new Map(churches.map((church) => [church.slug, church])))
      // Se a leitura falhar, a próxima página tenta de novo.
      fresh.catch(() => kept.get(key) === fresh && kept.delete(key))
      loading = fresh
    }
    // A mais usada fica por último; passando do limite, sai a que está há mais tempo sem uso.
    kept.set(key, loading)
    if (kept.size > KEPT_SHARDS) kept.delete(kept.keys().next().value!)
    return loading
  }

  return {
    payload,
    wire: () => index,
    complete: (churches) => Promise.all(churches.map(async (church) => (await shard(shardOf(church))).get(church.slug) ?? church)),
  }
}

/** Um país que já está inteiro na memória, guardado do mesmo jeito que o do build. */
export function storeCountry(payload: CountryPayload): StoredCountry {
  const { index, shards } = splitCountry(payload)
  return openCountry(index, async (key) => shards.get(key) ?? [])
}

/** O país lido do banco com só as igrejas que mudaram; `gone` traz o `id` das que saíram do ar. */
export type CountryChanges = CountryPayload & { gone: string[] }

/**
 * O país do build com o que mudou no banco depois dele: igreja nova, corrigida ou retirada.
 * No país grande as resumidas não levam `id`: `ids` traz o de cada uma, na mesma ordem. As
 * fichas que não mudaram continuam vindo das partes, sem ler o país inteiro.
 */
export function patchCountry(base: StoredCountry, ids: string[] | null, { gone, churches, ...now }: CountryChanges): StoredCountry {
  const replaced = new Set([...gone, ...churches.map(({ id }) => id)])
  if (!base.payload.brief) return whole({ ...now, churches: [...base.payload.churches.filter(({ id }) => !replaced.has(id)), ...churches] })

  const kept = ids ? base.payload.churches.filter((_, at) => !replaced.has(ids[at])) : base.payload.churches
  const changed = new Map(churches.map((church) => [church.slug, church]))
  const payload: CountryPayload = { ...now, brief: true, churches: [...kept.filter(({ slug }) => !changed.has(slug)), ...churches.map(briefChurch)] }
  let packed: PackedCountry | undefined
  return {
    payload,
    wire: () => (packed ??= packCountry(payload)),
    async complete(list) {
      const rest = await base.complete(list.filter(({ slug }) => !changed.has(slug)))
      let at = 0
      return list.map(({ slug }) => changed.get(slug) ?? rest[at++]!)
    },
  }
}
