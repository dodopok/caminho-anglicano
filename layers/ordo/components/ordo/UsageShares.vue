<script setup lang="ts">
import OrdoChartCard from './ChartCard.vue'
import OrdoDeltaChip from './DeltaChip.vue'
import OrdoIcon from './Icon.vue'
import OrdoSoonState from './SoonState.vue'
import OrdoUsageBars, { type UsageBar } from './UsageBars.vue'
import { errorText } from '../../composables/useReport'
import { useUsageApi } from '../../composables/useUsageApi'
import { useUsageContext, useWindowReport } from '../../composables/useUsageContext'
import { comparePeriods } from '../../utils/compare'
import { contentTitle, shareText } from '../../utils/usage'
import {
  DAY_SURFACE_SHEETS,
  SHARE_KINDS,
  SHARE_SURFACE_LABELS,
  daySurfaces,
  daysShown,
  firstDaySurface,
  firstKind,
  hasDays,
  kindOfSurface,
  kindRows,
  reachedRate,
  rowsOf,
  sent,
  shareKind,
  shareLabel,
  sharedContent,
  sharesBy,
  shareTotals,
  topChoice,
  type ShareKind,
  type ShareLine
} from '../../utils/usageShares'

// Compartilhamentos: the share sheets of the app and the web, from
// `GET admin/usage/shares`. How many sheets open, which card and format leave
// them, how many end shared or saved, what the cards carried (saints, Bible
// passages, seasons, rosaries) and which day they showed. What a card carried and its
// day come only from the app release that sends them; until then those two
// cards say so.
const api = useUsageApi()
const { previousLabel } = useUsageContext()
const shares = useWindowReport(range => api.shares(range, 20))
const sharesPrevious = useWindowReport((_, before) => before ? api.shares(before, 20) : Promise.resolve(null))

const surface = ref('')
const rows = computed(() => rowsOf(shares.data?.rows || [], surface.value || null))
const totals = computed(() => shareTotals(rows.value))
const before = computed(() => sharesPrevious.data ? shareTotals(rowsOf(sharesPrevious.data.rows || [], surface.value || null)) : null)
const surfaces = computed(() => sharesBy(shares.data?.rows || [], 'share_surface'))
const choice = computed(() => topChoice(rows.value))

const fmt = (value: number) => value.toLocaleString('pt-BR')
const percent = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)}%`
const rate = (line: ShareLine) => percent(reachedRate(line))

const headline = computed(() => {
  const now = totals.value
  if (!now.opened && !now.performed) return 'Nenhum compartilhamento no período'
  return `${fmt(now.opened)} ${now.opened === 1 ? 'folha aberta' : 'folhas abertas'}, ${fmt(sent(now))} ${sent(now) === 1 ? 'imagem enviada ou salva' : 'imagens enviadas ou salvas'}`
})

const metrics = computed(() => {
  const now = totals.value
  const was = before.value
  return [
    { key: 'opened', label: 'Folhas abertas', value: fmt(now.opened), delta: was ? comparePeriods(now.opened, was.opened) : null, note: 'quem tocou em compartilhar' },
    { key: 'shared', label: 'Compartilhadas', value: fmt(now.shared), delta: was ? comparePeriods(now.shared, was.shared) : null, note: 'saíram pela folha do sistema' },
    { key: 'saved', label: 'Salvas', value: fmt(now.saved), delta: was ? comparePeriods(now.saved, was.saved) : null, note: 'foram para as fotos ou baixadas' },
    { key: 'rate', label: 'Chegaram ao fim', value: percent(reachedRate(now)), delta: null, note: 'das folhas abertas, compartilhadas ou salvas' }
  ]
})

// Cards and formats count the images that left the sheet (shared or saved).
const bars = (lines: ShareLine[]): UsageBar[] => {
  const whole = lines.reduce((sum, line) => sum + sent(line), 0)
  return lines.filter(line => sent(line) > 0).map(line => ({
    key: line.key,
    label: line.label,
    value: sent(line),
    share: shareText(sent(line), whole),
    display: fmt(sent(line))
  }))
}
const optionBars = computed(() => bars(sharesBy(rows.value, 'share_option')))
const formatBars = computed(() => bars(sharesBy(rows.value, 'share_format')))

// What the cards carried: one kind at a time, picked here or by the sheet
// above when that sheet carries only one kind.
const kindPicked = ref<ShareKind | ''>('')
const content = computed(() => shares.data?.content || [])
const kind = computed<ShareKind>({
  get: () => kindPicked.value || kindOfSurface(surface.value || null) || firstKind(content.value),
  set: value => { kindPicked.value = value }
})
const kindInfo = computed(() => shareKind(kind.value))
const lines = computed(() => sharedContent(content.value, kind.value))
const linesWaiting = computed(() => !lines.value.length && kindRows(shares.data?.rows || [], kind.value).length > 0)
watch(surface, () => { kindPicked.value = '' })

// The day a card showed, per sheet: the sheet picked above when it shows a
// day, else the first that already says it.
const dayPicked = ref('')
const daySurface = computed({
  get: () => dayPicked.value || firstDaySurface(shares.data?.rows || [], surface.value || null),
  set: value => { dayPicked.value = value }
})
const dayChoices = computed(() => {
  const list = daySurfaces(shares.data?.rows || [])
  return list.includes(daySurface.value) ? list : [daySurface.value, ...list]
})
const dayRows = computed(() => rowsOf(shares.data?.rows || [], daySurface.value))
const days = computed(() => daysShown(dayRows.value))
const dayBars = computed<UsageBar[]>(() => {
  const whole = days.value.reduce((sum, line) => sum + line.opened, 0)
  return days.value.map(line => ({ key: line.key, label: line.label, value: line.opened, share: shareText(line.opened, whole), display: fmt(line.opened) }))
})
watch(surface, () => { dayPicked.value = '' })

const nameOf = (slug: string, title: string | null) => contentTitle({ content_slug: slug, title })
const waiting = (what: string) => `Sem dados ainda. ${what} chega com a versão do app que o envia; até ela estar nas lojas, só as contagens acima.`
const surfaceName = (key: string) => shareLabel(SHARE_SURFACE_LABELS, key)
</script>

<template>
  <OrdoSoonState v-if="shares.soon" title="Compartilhamentos em breve" text="A API em uso ainda não tem o relatório de compartilhamentos." />
  <template v-else>
    <OrdoChartCard :loading="shares.loading && !shares.data" eyebrow="Compartilhamentos" :title="headline" :description="choice ? `O que mais sai: ${choice.label} (${fmt(choice.count)}).` : 'Folhas de compartilhar do app e da web: cards, formatos e o que chega ao fim.'">
      <template #actions>
        <select v-model="surface" class="op-field op-usage__resource" aria-label="Folha de compartilhar">
          <option value="">Todas as folhas</option>
          <option v-for="line in surfaces" :key="line.key" :value="line.key">{{ line.label }}</option>
        </select>
      </template>
      <p v-if="shares.error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ errorText(shares.error) }}</p>
      <div v-else class="op-grid" style="--op-min: 200px">
        <div v-for="item in metrics" :key="item.key" class="op-metric op-metric--compact">
          <span class="op-metric__label">{{ item.label }}</span>
          <span class="op-metric__value">{{ item.value }}</span>
          <span class="op-metric__delta">
            <OrdoDeltaChip v-if="item.delta" :delta="item.delta" :label="previousLabel" />
            <span class="op-metric__delta-vs">{{ item.note }}</span>
          </span>
        </div>
      </div>
    </OrdoChartCard>

    <OrdoChartCard :loading="shares.loading && !shares.data" eyebrow="Por folha" title="Onde se compartilha" description="Folhas abertas e quantas terminaram numa imagem compartilhada ou salva.">
      <template v-if="surfaces.length">
        <div class="op-table-wrap op-only-wide">
          <table class="op-rank">
            <thead>
              <tr>
                <th scope="col">Folha</th>
                <th scope="col" class="is-num">Abertas</th>
                <th scope="col" class="is-num">Compartilhadas</th>
                <th scope="col" class="is-num">Salvas</th>
                <th scope="col" class="is-num">Chegaram ao fim</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="line in surfaces" :key="line.key" :class="{ 'is-selected': surface === line.key }">
                <td><span class="op-rank__name">{{ line.label }}</span></td>
                <td class="is-num">{{ fmt(line.opened) }}</td>
                <td class="is-num">{{ fmt(line.shared) }}</td>
                <td class="is-num">{{ fmt(line.saved) }}</td>
                <td class="is-num"><strong>{{ rate(line) }}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <dl class="op-statlist op-only-narrow">
          <div v-for="line in surfaces" :key="line.key" class="op-statlist__row">
            <dt>{{ line.label }}<small>{{ fmt(line.opened) }} abertas · {{ fmt(line.shared) }} compartilhadas · {{ fmt(line.saved) }} salvas</small></dt>
            <dd>{{ rate(line) }}</dd>
          </div>
        </dl>
      </template>
      <p v-else class="op-empty">{{ errorText(shares.error) || 'Nenhuma folha aberta no período.' }}</p>
    </OrdoChartCard>

    <section class="op-row">
      <OrdoChartCard class="op-grow-1" :loading="shares.loading && !shares.data" eyebrow="Card" title="Cards que saem" description="Imagens compartilhadas ou salvas, por card.">
        <OrdoUsageBars :items="optionBars" empty-message="Nenhuma imagem compartilhada ou salva no período." />
      </OrdoChartCard>
      <OrdoChartCard class="op-grow-1" :loading="shares.loading && !shares.data" eyebrow="Formato" title="Formatos que saem" description="Imagens compartilhadas ou salvas, por formato.">
        <OrdoUsageBars :items="formatBars" empty-message="Nenhuma imagem compartilhada ou salva no período." />
      </OrdoChartCard>
    </section>

    <section class="op-row">
      <OrdoChartCard class="op-grow-2" :loading="shares.loading && !shares.data" eyebrow="O que o card leva" :title="kindInfo.title" description="Folhas abertas e o que terminou compartilhado ou salvo.">
        <template #actions>
          <select v-model="kind" class="op-field op-usage__resource" aria-label="O que o card leva">
            <option v-for="item in SHARE_KINDS" :key="item.key" :value="item.key">{{ item.label }}</option>
          </select>
        </template>
        <template v-if="lines.length">
          <div class="op-table-wrap op-only-wide">
            <table class="op-rank">
              <thead>
                <tr>
                  <th><span class="op-sr-only">Posição</span></th>
                  <th scope="col">{{ kindInfo.column }}</th>
                  <th scope="col" class="is-num">Abertas</th>
                  <th scope="col" class="is-num">Compartilhadas</th>
                  <th scope="col" class="is-num">Salvas</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(line, index) in lines" :key="line.content_slug">
                  <td class="op-rank__n">{{ index + 1 }}</td>
                  <td><span class="op-rank__name"><span>{{ nameOf(line.content_slug, line.title) }}<small class="op-mono">{{ line.content_slug }}</small></span></span></td>
                  <td class="is-num"><strong>{{ fmt(line.opened) }}</strong></td>
                  <td class="is-num">{{ fmt(line.shared) }}</td>
                  <td class="is-num">{{ fmt(line.saved) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <dl class="op-statlist op-only-narrow">
            <div v-for="line in lines" :key="line.content_slug" class="op-statlist__row">
              <dt>{{ nameOf(line.content_slug, line.title) }}<small>{{ fmt(line.shared) }} compartilhadas · {{ fmt(line.saved) }} salvas</small></dt>
              <dd>{{ fmt(line.opened) }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="op-empty">{{ linesWaiting ? waiting(kindInfo.what) : kindInfo.none }}</p>
        <template v-if="lines.length" #footer>
          <span>O nome vem da API; quando ela não o conhece, o slug é lido como nome.</span>
        </template>
      </OrdoChartCard>
      <OrdoChartCard class="op-grow-1" :loading="shares.loading && !shares.data" eyebrow="Dia do card" title="Que dia o card mostra" :description="`${DAY_SURFACE_SHEETS[daySurface] || 'Folhas'} abertas, pelo dia do card contra o hoje de quem compartilha.`">
        <template v-if="dayChoices.length > 1" #actions>
          <select v-model="daySurface" class="op-field op-usage__resource" aria-label="Folha do dia do card">
            <option v-for="key in dayChoices" :key="key" :value="key">{{ surfaceName(key) }}</option>
          </select>
        </template>
        <OrdoUsageBars v-if="hasDays(dayRows)" :items="dayBars" />
        <p v-else class="op-empty">{{ dayRows.length ? waiting('O dia do card') : 'Nenhuma folha aberta no período.' }}</p>
      </OrdoChartCard>
    </section>
  </template>
</template>
