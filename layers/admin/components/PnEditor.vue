<script setup lang="ts">
import type { Topic } from '../../diretorio/lib/types'
import { changesOf, emptyForm, formOf, LANGUAGE_LABEL_OPTIONS, languageLabel, namesOf, newChurchOf, patchOf, problemsOf, revert, SECTIONS, type ChurchForm, type Section } from '../lib/form'
import { FEATURES, LINKS, type LinkKind } from '../lib/labels'
import { mapsLink } from '../lib/place'
import type { InboxRefs, PanelChurch, PanelCountry, Saved } from '../lib/types'

/**
 * A ficha inteira de uma igreja, por partes. Serve para corrigir (`church`), para publicar uma
 * nova e para conferir um aviso, que chega com as mudanças já feitas (`start`).
 */
const props = withDefaults(defineProps<{
  country: PanelCountry
  /** Ausente = igreja nova. */
  church?: PanelChurch | null
  start?: ChurchForm | null
  /** Partes abertas ao chegar. */
  focus?: Section[]
  inbox?: InboxRefs | null
  /** Página de onde veio a informação. */
  source?: string
  email?: string
  /** Mostra as mudanças antes da ficha, para conferir um aviso. */
  review?: boolean
  /** A pessoa avisou que o ponto está errado: procurar mesmo com o endereço igual. */
  seekPoint?: boolean
  /** O que dizer quando não há nenhuma mudança. */
  idle?: string
}>(), { church: null, start: null, focus: () => [], inbox: null, source: '', email: '' })
const emit = defineEmits<{ saved: [saved: Saved], dirty: [dirty: boolean] }>()

const { notify, published } = usePanel()
const isNew = computed(() => !props.church)
const from = computed(() => (props.church ? formOf(props.church.record) : emptyForm()))
const form = ref<ChurchForm>(structuredClone(toRaw(props.start) ?? from.value))
const source = ref(props.source)
const names = computed(() => namesOf(props.country))
const changes = computed(() => changesOf(from.value, form.value, names.value))
const problems = computed(() => problemsOf(form.value, { isNew: isNew.value }))
const problemAt = (key: string) => (tried.value ? problems.value.find((problem) => problem.key === key)?.message : undefined)
const tried = ref(false)
watch(() => changes.value.length > 0, (dirty) => emit('dirty', dirty), { immediate: true })

/* ---------- partes ---------- */

const order = Object.keys(SECTIONS) as Section[]
const sections = computed(() => (isNew.value ? (['identity', 'place', 'services', 'contact', 'clergy', 'positions', 'more'] as Section[]) : order))
const opened = ref(new Set<Section>(isNew.value ? ['identity', 'place', 'services', 'contact'] : props.focus))
const toggle = (section: Section) => (opened.value.has(section) ? opened.value.delete(section) : opened.value.add(section))
const changedIn = (section: Section) => changes.value.filter((change) => SECTIONS[section].keys.includes(change.key)).length
const root = useTemplateRef<HTMLElement>('root')
async function goTo(section: Section) {
  opened.value.add(section)
  await nextTick()
  root.value?.querySelector(`[data-section="${section}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
defineExpose({ goTo })

const summary = computed<Record<Section, string>>(() => {
  const value = form.value
  const names_ = names.value
  return {
    services: value.services.length ? `${value.services.length} ${value.services.length === 1 ? 'horário' : 'horários'}` : 'Não informado',
    place: [value.address, value.city].filter(Boolean).join(', ') || 'Sem endereço',
    contact: Object.entries(LINKS).filter(([kind]) => value.links[kind as LinkKind]).map(([, { label }]) => label).join(', ') || 'Nada ainda',
    clergy: value.clergy.join(', ') || 'Ninguém na ficha',
    identity: value.organization ? names_.organization(value.organization) : 'Falta a jurisdição',
    positions: Object.keys(value.answers).length ? `${Object.keys(value.answers).length} ${Object.keys(value.answers).length === 1 ? 'resposta própria' : 'respostas próprias'}` : 'Segue a jurisdição',
    more: [...value.books.map(names_.book), ...value.languages.map(languageLabel)].join(', ') || 'Nada ainda',
    status: `${value.closed ? 'Fechada' : 'Aberta'}${value.unchecked ? ', não conferida' : ''}`,
  }
})

/* ---------- jurisdição e posições ---------- */

const organizations = computed(() => props.country.organizations.filter((organization) => !organization.network).sort((a, b) => a.names.pt.localeCompare(b.names.pt)))
const dioceses = computed(() => props.country.dioceses.filter((diocese) => diocese.organization === form.value.organization))
watch(() => form.value.organization, () => {
  if (form.value.diocese && !dioceses.value.some((diocese) => diocese.slug === form.value.diocese)) form.value.diocese = ''
})
const diocese = computed(() => props.country.dioceses.find((entry) => entry.slug === form.value.diocese))
const inherited = computed(() => ({ ...props.country.organizations.find((entry) => entry.slug === form.value.organization)?.answers, ...diocese.value?.answers }))
const topicsHere = computed(() => (props.review ? (changes.value.flatMap(({ key }) => (key.startsWith('answers.') ? [key.slice(8) as Topic] : []))) : undefined))
const showAllTopics = ref(!props.review || !topicsHere.value?.length)

const FEATURE_LIST = Object.entries(FEATURES) as Array<[keyof typeof FEATURES, string]>
const FEATURE_STATES = [{ label: 'Não sei', value: undefined }, { label: 'Tem', value: true }, { label: 'Não tem', value: false }]
function setFeature(id: keyof typeof FEATURES, value: boolean | undefined) {
  const { [id]: _, ...others } = form.value.features
  form.value.features = value === undefined ? others : { ...others, [id]: value }
}

/* ---------- ponto do endereço novo ---------- */

const point = usePointSeek({ form, from, country: () => props.country, active: () => !isNew.value, force: () => Boolean(props.seekPoint) })
const { state: pointState, moved, guess } = point
const distance = computed(() => (moved.value === null ? '' : moved.value < 1 ? `a ${Math.round(moved.value * 1000)} m do antigo` : `a ${moved.value.toLocaleString('pt-BR', { maximumFractionDigits: moved.value < 10 ? 1 : 0 })} km do antigo`))

/* ---------- publicar ---------- */

const saving = ref(false)
const sourceProblem = computed(() => (source.value.trim() && !/^https?:\/\/[^\s.]+\.\S+$/i.test(source.value.trim()) ? 'Use o endereço inteiro, com https://' : ''))
async function save() {
  if (saving.value) return
  tried.value = true
  if (problems.value.length || sourceProblem.value) {
    const [first] = problems.value
    const section = first && order.find((entry) => SECTIONS[entry].keys.includes(first.key))
    if (section) void goTo(section)
    return notify(first?.message ?? sourceProblem.value, { tone: 'bad' })
  }
  if (!isNew.value && !changes.value.length) return
  saving.value = true
  if (!(await point.ready())) {
    saving.value = false
    root.value?.querySelector('.pn-point')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return notify('Não achei o endereço novo no mapa. Confira o ponto antes de publicar.', { tone: 'bad' })
  }
  try {
    const saved = isNew.value
      ? await panelApi<Saved>('churches', { method: 'POST', body: { country: props.country.country.code, ...newChurchOf(form.value, today()), email: props.email || null, inbox: props.inbox } })
      : await panelApi<Saved>('churches/save', {
          method: 'POST',
          body: { id: props.church!.id, previousOrganization: props.church!.record.organization, ...patchOf(from.value, form.value, { today: today(), source: source.value.trim() || undefined }), inbox: props.inbox },
        })
    tried.value = false
    void published(saved, isNew.value ? 'Igreja publicada' : 'Correção publicada')
    emit('saved', saved)
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    saving.value = false
  }
}
// Salva e fica na mesma tela: a ficha nova passa a ser o ponto de partida.
// Um aviso a mais ou a menos muda só o que ele diz; o que já foi corrigido à mão fica.
watch(() => props.start, (start, old) => {
  if (!start || !old) return
  for (const { key } of changesOf(old, start)) revert(form.value, toRaw(start), key)
})
watch(() => props.church, (church, old) => church && church !== old && (form.value = formOf(church.record)))

const place = useTemplateRef<{ search: (quiet?: boolean) => Promise<unknown> } | null>('place')
onMounted(() => {
  // Um cadastro chega sem o ponto: já procura pelo endereço que a pessoa escreveu.
  if (isNew.value && form.value.lat === null && form.value.city) void (place.value as unknown as Array<{ search: (quiet?: boolean) => Promise<unknown> }>)?.[0]?.search(true)
})
const onKey = (event: KeyboardEvent) => {
  if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  void save()
}
const listing = ref(false)
const reset = () => (form.value = structuredClone(from.value))
</script>

<template>
  <div ref="root" class="pn-editor" @keydown="onKey">
    <section v-if="review" class="pn-card pn-review">
      <h2>{{ changes.length ? 'Como fica se você publicar' : idle ? 'Nada de novo' : 'O que mudar na ficha' }}</h2>
      <PnChanges v-if="changes.length" :changes="changes" @revert="revert(form, from, $event)" />
      <p v-else class="mut">{{ idle || 'Leia o que a pessoa contou e corrija abaixo. Nada foi mudado ainda.' }}</p>
    </section>

    <div v-if="pointState !== 'idle'" class="pn-point" :class="`is-${pointState}`" role="status">
      <p v-if="pointState === 'searching'"><span class="pn-spin" />Procurando no mapa o endereço novo</p>
      <p v-else-if="pointState === 'found'"><PnIcon name="pin" /><span>Ponto no mapa trocado pelo do endereço novo{{ distance && `, ${distance}` }}. <a class="lk" :href="mapsLink(form.lat!, form.lng!)" target="_blank" rel="noopener">Ver no mapa</a></span></p>
      <p v-else-if="pointState === 'same'"><PnIcon name="check" /><span>O ponto no mapa já está neste endereço.</span></p>
      <template v-else>
        <p><PnIcon name="warning" /><span>Não achei este endereço no mapa, e o ponto ainda é o antigo.<template v-if="guess"> O mais parecido é “{{ guess.label }}”.</template></span></p>
        <div class="pn-actions">
          <button v-if="guess" type="button" class="bt p3" @click="point.useGuess">Usar este</button>
          <button type="button" class="bt p3" @click="goTo('place')"><PnIcon name="map" />Marcar no mapa</button>
          <button type="button" class="bt p3" @click="point.keep">O antigo está certo</button>
        </div>
      </template>
    </div>

    <TransitionGroup name="pn-row" tag="div" class="pn-sections">
      <section v-for="section in sections" :key="section" class="pn-card pn-section" :class="{ 'is-open': opened.has(section) }" :data-section="section">
        <h3>
          <button type="button" :aria-expanded="opened.has(section)" @click="toggle(section)">
            <span>{{ SECTIONS[section].label }}<small v-if="!opened.has(section)">{{ summary[section] }}</small></span>
            <em v-if="changedIn(section) && !isNew" class="pn-dot">{{ changedIn(section) }}</em>
            <PnIcon name="down" />
          </button>
        </h3>
        <div class="pn-fold"><div v-if="opened.has(section)" class="pn-fold-in">
          <template v-if="section === 'identity'">
            <label class="pn-field"><span>Nome</span><input v-model="form.name" maxlength="200" :aria-invalid="Boolean(problemAt('name'))" /><small v-if="problemAt('name')" class="pn-warn">{{ problemAt('name') }}</small></label>
            <label class="pn-field"><span>Jurisdição</span>
              <select v-model="form.organization" :aria-invalid="Boolean(problemAt('organization'))"><option value="" disabled>Escolha</option><option v-for="organization in organizations" :key="organization.slug" :value="organization.slug">{{ organization.names.pt }}{{ organization.acronym ? ` (${organization.acronym})` : '' }}</option></select>
              <small v-if="problemAt('organization')" class="pn-warn">{{ problemAt('organization') }}</small>
            </label>
            <label v-if="dioceses.length" class="pn-field"><span>Diocese</span>
              <select v-model="form.diocese"><option value="">Não sei</option><option v-for="entry in dioceses" :key="entry.slug" :value="entry.slug">{{ entry.names.pt }}</option></select>
            </label>
          </template>

          <template v-else-if="section === 'services'">
            <PnServices v-model="form.services" />
            <small v-if="problemAt('services')" class="pn-warn">{{ problemAt('services') }}</small>
          </template>

          <template v-else-if="section === 'place'">
            <PnPlace ref="place" v-model="form" :country="country" />
            <small v-if="problemAt('point') || problemAt('city')" class="pn-warn">{{ problemAt('city') ?? problemAt('point') }}</small>
          </template>

          <div v-else-if="section === 'contact'" class="pn-grid">
            <label v-for="({ label, placeholder }, kind) in LINKS" :key="kind" class="pn-field">
              <span>{{ label }}<a v-if="/^https?:/.test(form.links[kind])" :href="form.links[kind]" target="_blank" rel="noopener noreferrer">Abrir</a></span>
              <input v-model="form.links[kind]" :placeholder="placeholder" :inputmode="kind === 'phone' || kind === 'whatsapp' ? 'tel' : 'url'" autocapitalize="off" autocomplete="off" :aria-invalid="Boolean(problemAt(`links.${kind}`))" />
              <small v-if="problemAt(`links.${kind}`)" class="pn-warn">{{ problemAt(`links.${kind}`) }}</small>
            </label>
          </div>

          <PnTags v-else-if="section === 'clergy'" v-model="form.clergy" label="Quem serve na igreja, com o título" placeholder="Rev. Maria Silva" />

          <template v-else-if="section === 'positions'">
            <PnPositions v-model="form.answers" :inherited="inherited" :from="diocese?.answers ? 'a diocese ou a jurisdição' : 'a jurisdição'" :only="showAllTopics ? undefined : topicsHere" />
            <button v-if="!showAllTopics" type="button" class="lk" @click="showAllTopics = true">Mostrar todos os assuntos</button>
          </template>

          <template v-else-if="section === 'more'">
            <PnTags v-model="form.books" label="Livro de oração que a própria igreja diz usar" :options="country.books.map((book) => ({ value: book.code, label: book.names.pt }))" placeholder="Escolher o livro" :label-of="names.book" />
            <PnTags v-model="form.languages" label="Idiomas do culto" :options="LANGUAGE_LABEL_OPTIONS" placeholder="Escolher o idioma" :label-of="languageLabel" />
            <div v-for="[id, label] in FEATURE_LIST" :key="id" class="pn-field"><span>{{ label }}</span>
              <div class="pn-seg"><button v-for="state in FEATURE_STATES" :key="state.label" type="button" :aria-pressed="form.features[id] === state.value" @click="setFeature(id, state.value)">{{ state.label }}</button></div>
            </div>
            <label class="pn-field"><span>Sobre a igreja</span><textarea v-model="form.description" rows="4" maxlength="3000" /></label>
          </template>

          <template v-else-if="section === 'status'">
            <div class="pn-field"><span>Situação</span>
              <div class="pn-seg"><button type="button" :aria-pressed="!form.closed" @click="form.closed = false">Aberta</button><button type="button" :aria-pressed="form.closed" @click="form.closed = true">Fechou</button></div>
              <small class="mut">Uma igreja fechada sai da busca, e a página dela avisa.</small>
            </div>
            <label v-if="from.unchecked" class="pn-check"><input type="checkbox" :checked="!form.unchecked" @change="form.unchecked = !($event.target as HTMLInputElement).checked" /><span>Conferi estes dados com a igreja<small>Tira da página o aviso de que ninguém conferiu.</small></span></label>
            <slot name="status" />
          </template>
        </div></div>
      </section>
    </TransitionGroup>

    <Transition name="pn-bar">
      <div v-if="changes.length || isNew" class="pn-bar">
        <Transition name="pn-pop">
          <div v-if="listing" class="pn-bar-list">
            <PnChanges v-if="!isNew" :changes="changes" @revert="revert(form, from, $event)" />
            <label v-if="!isNew" class="pn-field"><span>Página onde isto está escrito (opcional)</span><input v-model="source" placeholder="https://" inputmode="url" autocapitalize="off" /><small :class="sourceProblem ? 'pn-warn' : 'mut'">{{ sourceProblem || 'O site cita como a fonte desta parte da ficha.' }}</small></label>
          </div>
        </Transition>
        <div class="pn-bar-in">
          <button v-if="!isNew" type="button" class="pn-bar-count" :aria-expanded="listing" @click="listing = !listing">
            <b :key="changes.length" class="pn-tick">{{ changes.length }}</b>{{ changes.length === 1 ? 'mudança' : 'mudanças' }}<PnIcon name="down" />
          </button>
          <span v-else class="mut">{{ problems.length ? problems[0]!.message : 'Pronta para publicar' }}</span>
          <button v-if="!isNew && !review" type="button" class="bt p3" @click="reset">Descartar</button>
          <button type="button" class="bt p1" :disabled="saving" @click="save"><span v-if="saving" class="pn-spin" /><PnIcon v-else name="check" />{{ isNew ? 'Publicar igreja' : 'Publicar' }}</button>
        </div>
      </div>
    </Transition>
  </div>
</template>
