import type { InjectionKey, Ref, ShallowRef } from 'vue'
import { onFirstTouch, whenIdle } from '../client/idle'
import { isMany, unpackCountry, type PackedCountry } from '../lib/brief'
import { createDirectory, fullDirectory, type Directory, type Item } from '../lib/directory'
import { CHOICE_COOKIES } from '../lib/entry'
import type { PageData } from '../lib/page'
import { newQuiz, restoreQuiz, type QuizState } from '../lib/quiz'
import { normalize, without } from '../lib/normalize'
import { postalFile, type PostalRow } from '../lib/postal'
import { countryOfTimezone } from '../lib/timezones'
import type { PageResponse } from '../lib/response'
import { DEFAULT_COUNTRY, pathFor, type DirectoryRoute } from '../lib/routes'
import type { ReportTarget } from '../lib/report'
import { citiesFrom, filtersToQuery, type Filters, type Place } from '../lib/search'
import { itemRoute } from '../lib/seo'
import { textFor, type Text } from '../lib/text'
import type { Church, City, CityRow, CountryPayload, CountrySummary, Lang } from '../lib/types'

/** O que está aberto na folha, por cima da página. */
export type Sheet =
  { kind: 'item'; key: string } | { kind: 'organization'; slug: string } | { kind: 'countries' } | { kind: 'filters' } | { kind: 'compare'; slugs: string[] }

export interface DirectoryContext {
  lang: Lang
  t: Text
  page: Ref<PageData>
  paths: Ref<Record<Lang, string>>
  /** Começa com os dados da página e passa a ter o país inteiro depois de `load()`. */
  directory: ShallowRef<Directory>
  load: () => Promise<Directory>
  cities: ShallowRef<City[]>
  loadCities: () => Promise<City[]>
  /** Os códigos postais vizinhos do que foi digitado; vazio se não for um código do país. */
  loadPostalCodes: (typed: string) => Promise<PostalRow[]>
  /** Lugar buscado, para a folha dizer a distância e o lado. */
  origin: ShallowRef<Place | null>
  /** Momento usado nos textos ("hoje", "amanhã"); o do servidor até a página abrir. */
  now: Ref<number>
  mounted: Ref<boolean>
  saved: Ref<Set<string>>
  toggleSaved: (item: Item) => void
  quiz: Ref<QuizState>
  usePlace: (place: Place) => void
  link: (route: DirectoryRoute) => string
  itemLink: (item: Item) => string
  searchLink: (filters: Filters) => string
  goSearch: (filters: Filters, typed?: string) => void
  goCountry: (country: Pick<CountrySummary, 'code' | 'slug' | 'slugEn'>) => void
  /** Pede a página do país antes do clique, para a troca ser na hora. */
  warmCountry: (country: Pick<CountrySummary, 'code' | 'slug' | 'slugEn'>) => void
  sheet: ShallowRef<Sheet | null>
  openSheet: (sheet: Sheet) => void
  closeSheet: () => void
  openItem: (item: Item, event?: MouseEvent) => void
  openOrganization: (slug: string, event?: MouseEvent) => void
  report: ShallowRef<ReportTarget | 'find' | null>
  toast: Ref<string>
  notify: (message: string) => void
}

const KEY: InjectionKey<DirectoryContext> = Symbol('directory')

export function useDirectory(): DirectoryContext {
  const context = inject(KEY)
  if (!context) throw new Error('useDirectory() só funciona dentro de DirPage')
  return context
}

/* ---------- guardado no aparelho ---------- */

/** Leitura e escrita no aparelho; em janela anônima pode falhar, e tudo segue sem guardar. */
export const deviceStorage = {
  read<T>(name: string, fallback: T): T {
    try {
      return (JSON.parse(localStorage.getItem(`dir-${name}`) ?? 'null') as T | null) ?? fallback
    } catch {
      return fallback
    }
  },
  write(name: string, value: unknown) {
    try {
      if (value === null) localStorage.removeItem(`dir-${name}`)
      else localStorage.setItem(`dir-${name}`, JSON.stringify(value))
    } catch {
      // Sem espaço ou sem permissão: a página funciona igual.
    }
  },
}

/** Um ano. O cookie existe para a raiz do domínio, que é respondida no servidor, saber da escolha. */
const keepChoice = (name: string, value: string) => (document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`)

/** O país ou a língua que a pessoa escolheu à mão: vale mais que o que o site deduz. */
export function rememberCountry(code: string) {
  deviceStorage.write('country', code)
  keepChoice(CHOICE_COOKIES.country, code)
}
export function rememberLanguage(lang: Lang) {
  deviceStorage.write('lang', lang)
  keepChoice(CHOICE_COOKIES.lang, lang)
}

/* ---------- dados do país inteiro, uma vez por visita ---------- */

const loading = new Map<string, Promise<unknown>>()
const loaded = new Map<string, unknown>()

/** Guarda o resultado; se falhar, a próxima chamada tenta de novo. */
export function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  const current = loading.get(key) as Promise<T> | undefined
  if (current) return current
  const promise = load()
  loading.set(key, promise)
  promise.then(
    (value) => loaded.set(key, value),
    () => loading.delete(key),
  )
  return promise
}

export const loadCountry = (code: string) =>
  once(`country-${code}`, async () => unpackCountry(await $fetch<CountryPayload | PackedCountry>(`/api/diretorio/pais/${code}`)))
/** Uma igreja com tudo, quando o país chegou resumido (`lib/brief.ts`). */
export const loadChurch = (code: string, slug: string) => once(`church-${code}-${slug}`, () => $fetch<Church>(`/api/diretorio/igreja/${code}/${slug}`))
export const loadCountries = () => once('countries', () => $fetch<CountrySummary[]>('/api/diretorio/paises'))
/** O que já chegou nesta visita, sem esperar nem começar um pedido. */
export const loadedCountry = (code: string) => loaded.get(`country-${code}`) as CountryPayload | undefined
export const loadedCountries = () => loaded.get('countries') as CountrySummary[] | undefined
/** Arquivos de `public/diretorio`: mapas, cidades e planisfério. */
export const loadFile = <T>(path: string) => once(path, () => $fetch<T>(`/diretorio/${path}.json`, { responseType: 'json' }))
/** Parte de uma tabela dividida em arquivos: a que não existe não tem nada, e isso não é erro. */
const loadPart = <T>(path: string) =>
  loadFile<T[]>(path).catch((error: { statusCode?: number }) => {
    if (error.statusCode === 404) return []
    throw error
  })

const CITY_FILES =
  'AD AE AG AO AR AS AT AU AW BB BD BE BG BH BI BM BO BR BS BW BZ CA CD CH CI CL CO CR CU CY CZ DE DK DO DZ EC EE EG ENG ES ET FI FJ FR GD GE GG GH GI GM GR GT GU GY HK HN HT HU ID IE IL IM IN IQ IS IT JE JM JO JP KE KH KN KR KW KY LA LB LC LK LR LS LU LV MA MC MG MM MP MS MT MU MW MX MY MZ NA NG NI NL NO NZ OM PA PE PG PH PK PL PS PT PY QA RO RS RU RW SB SCT SD SE SG SH SI SL SN SS SV SZ TC TH TN TO TR TT TW TZ UA UG US UY VC VE VN VU WLS WS ZA ZM ZW'.split(
    ' ',
  )

async function loadCityRows(code: string): Promise<CityRow[]> {
  if (CITY_FILES.includes(code)) return loadFile<CityRow[]>(`cidades/${code}`)
  return (await loadFile<Record<string, CityRow[]>>('cidades/outros'))[code] ?? []
}

/* ---------- contexto da página ---------- */

/** O país inteiro, se já chegou; senão, a parte que veio com a página. */
function directoryOf({ payload, totals }: PageData, lang: Lang): Directory {
  const country = loadedCountry(payload.country.code)
  return country ? fullDirectory(country, lang) : createDirectory(payload, lang, totals)
}

export type DirectoryPage = Exclude<PageResponse, { redirect: string }>

/** O contexto dura a visita inteira num idioma; `show` troca a página mostrada. */
export function provideDirectory(lang: Lang, first: DirectoryPage): DirectoryContext & { show: (next: DirectoryPage) => void } {
  const router = useRouter()
  const t = textFor(lang)
  const page = shallowRef(first.page)
  const paths = shallowRef(first.paths)
  const directory = shallowRef(directoryOf(first.page, lang))
  const cities = shallowRef<City[]>([])
  const origin = shallowRef<Place | null>(null)
  // O HTML compartilhado não leva o instante da geração. O relógio começa em onMounted.
  const now = ref(0)
  const mounted = ref(false)
  const saved = useState('directory-saved', () => new Set<string>())
  const quiz = useState<QuizState>('directory-quiz', newQuiz)
  const sheet = shallowRef<Sheet | null>(null)
  const report = shallowRef<ReportTarget | 'find' | null>(null)
  const toast = ref('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  const load = async () => {
    if (!directory.value.partial) return directory.value
    const { code } = directory.value.country
    const full = fullDirectory(await loadCountry(code), lang)
    // Trocou de país enquanto este chegava: o que está na tela é do outro.
    if (directory.value.country.code === code) directory.value = full
    return full
  }
  const loadCities = async () => {
    if (!cities.value.length) {
      const { code } = directory.value.country
      const [rows, full] = await Promise.all([loadCityRows(code), load()])
      const list = citiesFrom(rows, full)
      if (directory.value.country.code === code) cities.value = list
      return list
    }
    return cities.value
  }
  const loadPostalCodes = async (typed: string) => {
    const file = postalFile(typed, directory.value.country.code)
    return file ? loadPart<PostalRow>(file) : []
  }
  const show = (next: DirectoryPage) => {
    const { country } = directory.value
    const { code } = next.page.payload.country
    if (code !== country.code) {
      cities.value = []
      warm(code, next.page.totals.items)
      quiz.value = restoreQuiz(quiz.value, t, code)
    }
    if (code !== country.code || directory.value.partial) directory.value = directoryOf(next.page, lang)
    page.value = next.page
    paths.value = next.paths
    sheet.value = null
    report.value = null
    now.value = Date.now()
  }

  const link = (route: DirectoryRoute) => pathFor(route, directory.value.country, lang, directory.value.regions)
  const itemLink = (item: Item) => link(itemRoute(item))
  const searchLink = (filters: Filters) => {
    const query = new URLSearchParams(filtersToQuery(filters, lang)).toString()
    return link({ view: 'search' }) + (query ? `?${query}` : '')
  }
  /** O último lugar escolhido vale em tudo: na busca, no quiz e no resultado dele. */
  const usePlace = ({ name, region, lat, lng, churches }: Place) => {
    Object.assign(quiz.value, { place: { name, region, lat, lng, churches }, country: directory.value.country.code })
    deviceStorage.write('quiz', quiz.value)
  }
  const goSearch = (filters: Filters, typed = '') => {
    if (filters.place) usePlace(filters.place)
    rememberSearch(directory.value.country.code, typed, filters)
    void router.push(searchLink(filters))
  }
  /** A mesma tela no outro país, quando ela existe lá; senão, o início. */
  const countryPath = (country: Pick<CountrySummary, 'code' | 'slug' | 'slugEn'>) => {
    const view = page.value.route.view
    const target: DirectoryRoute = view === 'quiz' || view === 'organizations' || view === 'add' || view === 'search' ? { view } : { view: 'home' }
    return pathFor(target, country, lang)
  }
  const warmCountry = (country: Pick<CountrySummary, 'code' | 'slug' | 'slugEn'>) => warmDirectoryPage(countryPath(country))
  const goCountry = (country: Pick<CountrySummary, 'code' | 'slug' | 'slugEn'>) => {
    rememberCountry(country.code)
    void router.push(countryPath(country))
  }

  const notify = (message: string) => {
    toast.value = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast.value = ''), 2400)
  }
  const toggleSaved = (item: Item) => {
    const next = new Set(saved.value)
    if (next.has(item.key)) next.delete(item.key)
    else next.add(item.key)
    saved.value = next
    deviceStorage.write('saved', [...next])
    notify(next.has(item.key) ? t.common.saved : t.common.unsaved)
  }

  /*
   * A folha de uma igreja muda o endereço para o dela, sem sair da página: o botão
   * Voltar fecha a folha, e recarregar ou compartilhar abre a página da igreja. De uma
   * folha para outra o endereço é trocado, para Voltar sempre fechar.
   */
  const addressOf = (target: Sheet): string | null => {
    if (target.kind === 'organization') return link({ view: 'organization', slug: target.slug })
    const item = target.kind === 'item' && directory.value.items.find((entry) => entry.key === target.key)
    return item ? itemLink(item) : null
  }
  const openSheet = (next: Sheet) => {
    const address = addressOf(next)
    if (address) {
      const state = history.state ?? {}
      if (state.sheet) history.replaceState({ ...state, current: address }, '', address)
      else
        history.pushState(
          { ...state, back: state.current ?? null, current: address, forward: null, position: (state.position ?? 0) + 1, sheet: true },
          '',
          address,
        )
    }
    sheet.value = next
  }
  const closeSheet = () => {
    if (history.state?.sheet) history.back()
    else sheet.value = null
  }
  /** Saiu do endereço da folha: ela fecha. Avançar de novo abre a página da igreja, pela rota. */
  const onPopState = () => {
    sheet.value = null
  }

  /** Clique com Ctrl, com o botão do meio ou sem JavaScript segue o link de verdade. */
  const intercepts = (event?: MouseEvent) => {
    if (event && (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return false
    event?.preventDefault()
    return true
  }
  const openItem = (item: Item, event?: MouseEvent) => {
    if (!intercepts(event)) return
    void load().then(
      () => openSheet({ kind: 'item', key: item.key }),
      () => router.push(itemLink(item)),
    )
  }
  const openOrganization = (slug: string, event?: MouseEvent) => {
    if (!intercepts(event)) return
    void load().then(
      () => openSheet({ kind: 'organization', slug }),
      () => router.push(link({ view: 'organization', slug })),
    )
  }

  /**
   * Com o país inteiro no aparelho, as próximas telas abrem sem esperar a rede. País pequeno
   * vem assim que o aparelho fica à toa; o índice de um país grande pesa centenas de KB, e só
   * vem quando a pessoa mexe na página.
   */
  let cancelWarm = () => {}
  const warm = (code: string, churches: number) => {
    cancelWarm()
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const fetchAll = () =>
      void Promise.all([loadCountry(code), loadCountries()]).then(
        ([payload]) => whenIdle(() => fullDirectory(payload, lang)),
        () => null,
      )
    if (isMany(churches)) cancelWarm = onFirstTouch(fetchAll)
    else whenIdle(fetchAll)
  }

  onMounted(() => {
    mounted.value = true
    warm(directory.value.country.code, page.value.totals.items)
    now.value = Date.now()
    saved.value = new Set(deviceStorage.read<string[]>('saved', []))
    const kept = deviceStorage.read<QuizState | null>('quiz', null)
    if (kept?.answers) quiz.value = restoreQuiz(kept, t, directory.value.country.code)
    watch(quiz, (value) => deviceStorage.write('quiz', value), { deep: true })
    window.addEventListener('popstate', onPopState)
  })
  onBeforeUnmount(() => {
    clearTimeout(toastTimer)
    cancelWarm()
    window.removeEventListener('popstate', onPopState)
  })

  const context: DirectoryContext = {
    lang,
    t,
    page,
    paths,
    directory,
    load,
    cities,
    loadCities,
    loadPostalCodes,
    origin,
    now,
    mounted,
    saved,
    toggleSaved,
    quiz,
    usePlace,
    link,
    itemLink,
    searchLink,
    goSearch,
    goCountry,
    warmCountry,
    sheet,
    openSheet,
    closeSheet,
    openItem,
    openOrganization,
    report,
    toast,
    notify,
  }
  provide(KEY, context)
  return { ...context, show }
}

/* ---------- buscas recentes ---------- */

export interface RecentSearch {
  label: string
  filters: Filters
}

export const recentSearches = (code: string) => deviceStorage.read<Record<string, RecentSearch[]>>('recent', {})[code] ?? []

function rememberSearch(code: string, typed: string, filters: Filters) {
  const label = typed.trim()
  if (!label || filters.place?.postalCode) return
  const all = deviceStorage.read<Record<string, RecentSearch[]>>('recent', {})
  all[code] = [{ label, filters }, ...(all[code] ?? []).filter((entry) => normalize(entry.label) !== normalize(label))].slice(0, 4)
  deviceStorage.write('recent', all)
}

export function forgetSearches(code: string) {
  const all = deviceStorage.read<Record<string, RecentSearch[]>>('recent', {})
  deviceStorage.write('recent', without(all, code))
}

/** Fuso do aparelho → país onde a busca começa. */
export function countryFromTimezone(lang: Lang): string {
  try {
    return countryOfTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? DEFAULT_COUNTRY[lang]
  } catch {
    return DEFAULT_COUNTRY[lang]
  }
}
