<script setup lang="ts">
import OrdoBarList, { type BarListItem } from './BarList.vue'
import OrdoChartCard from './ChartCard.vue'
import OrdoMetricCard from './MetricCard.vue'
import OrdoTrendChart from './TrendChart.vue'
import { createReport, errorText } from '../../composables/useReport'
import { useOrdoApi } from '../../composables/useOrdoApi'
import { comparePeriods, previousLabel as previousLabelFor } from '../../utils/compare'
import { buildSeries } from '../../utils/series'
import { periodShortLabel, type PeriodValue } from '../../utils/period'
import {
  DURATION_BUCKETS,
  END_REASON_LABELS,
  KIND_LABELS,
  PROGRESS_BUCKETS,
  SOURCE_LABELS,
  bucketItems,
  completionPercent,
  hourPoints,
  labelledItems,
  minutesText,
  nothingPrayed,
  peakOf,
  rankingRows,
  totalTimeText,
  weekdayPoints,
  type BucketItem
} from '../../utils/rosaryMetrics'
import { isSessionError } from '../../types/dashboard'

// Prática › Rosários: every rosary a signed-in person prayed, from the API's
// own record (GET admin/rosary/metrics), as the offices prayed are. Until the
// API has the report it answers 404 and the view says "em breve"; until the
// app sends the prayers, the period is simply empty.
const props = withDefaults(defineProps<{
  period: PeriodValue
  monthly: boolean
  /** Bumped by the page's refresh button. */
  reloadKey?: number
}>(), { reloadKey: 0 })

const { fetchRosaryMetrics } = useOrdoApi()
const report = createReport(() => fetchRosaryMetrics({ start_date: props.period.start, end_date: props.period.end }), { lazy: false })
const state = report.state
const load = () => report.load()
watch(() => `${props.period.start}|${props.period.end}|${props.reloadKey}`, () => load(), { immediate: true })

const data = computed(() => state.data)
const totals = computed(() => data.value?.totals || null)
const previous = computed(() => data.value?.previous || null)
const shortPeriod = computed(() => periodShortLabel(props.period))
const previousLabel = computed(() => previousLabelFor(props.period) || 'período anterior')
const loading = computed(() => state.loading && !data.value)

const fmt = (value: number | null | undefined) => (value ?? 0).toLocaleString('pt-BR')
const decimal = (value: number | null | undefined) => value === null || value === undefined ? '—' : value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const percent = (value: number | null) => value === null ? '—' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

const completion = computed(() => completionPercent(totals.value))
const deltas = computed(() => ({
  sessions: comparePeriods(totals.value?.sessions, previous.value?.sessions),
  people: comparePeriods(totals.value?.people, previous.value?.people),
  minutes: comparePeriods(totals.value?.minutes, previous.value?.minutes, { format: totalTimeText }),
  avg: comparePeriods(totals.value?.avg_minutes, previous.value?.avg_minutes, { format: minutesText, lowerIsBetter: false }),
  completion: comparePeriods(completion.value, completionPercent(previous.value), { kind: 'rate' }),
  perPerson: comparePeriods(totals.value?.per_person, previous.value?.per_person, { format: decimal })
}))

const empty = computed(() => state.settled && !state.loading && Boolean(data.value) && nothingPrayed(data.value))
const soon = computed(() => state.settled && state.soon)
const failed = computed(() => state.settled && !state.soon && Boolean(state.error) && !isSessionError(state.error) && !data.value)

const daily = computed(() => buildSeries(
  (data.value?.by_day || []).map(day => ({ date: day.date, value: day.sessions })),
  props.period.start,
  props.period.end,
  { monthly: props.monthly }
))
const hours = computed(() => hourPoints(data.value?.by_hour))
const weekdays = computed(() => weekdayPoints(data.value?.by_weekday))
const peakHour = computed(() => peakOf(hours.value))
const peakDay = computed(() => peakOf(weekdays.value))

const ranking = computed(() => rankingRows(data.value?.top_rosaries, totals.value?.sessions || 0))
const topShare = computed(() => {
  const first = ranking.value.find(row => !row.private)
  return first && first.share ? Math.round(first.share * 100) : null
})

const bars = (items: BucketItem[], color: string, total = items.reduce((sum, item) => sum + item.value, 0)): BarListItem[] => items.map(item => ({
  key: item.key,
  label: item.label,
  value: item.value,
  display: fmt(item.value),
  share: total ? percent(Math.round(item.value / total * 1000) / 10) : undefined,
  color
}))
const progressItems = computed(() => bars(bucketItems(data.value?.progress, PROGRESS_BUCKETS), 'var(--op-s1)'))
const durationItems = computed(() => bars(bucketItems(data.value?.durations, DURATION_BUCKETS), 'var(--op-s2)'))
const kindItems = computed(() => bars(labelledItems(data.value?.by_kind, 'rosary_kind', KIND_LABELS), 'var(--op-s4)'))
const sourceItems = computed(() => bars(labelledItems(data.value?.by_source, 'source', SOURCE_LABELS), 'var(--op-s3)'))
const endItems = computed(() => bars(labelledItems(data.value?.end_reasons, 'end_reason', END_REASON_LABELS), 'var(--op-s5)'))

const NARROW = 6
const showAll = ref(false)
const narrowRows = computed(() => showAll.value ? ranking.value : ranking.value.slice(0, NARROW))
</script>

<template>
  <div class="op-rosary" style="display: flex; flex-direction: column; gap: 26px">
    <section v-if="soon" class="op-state">
      <h2>Os rosários orados ainda não estão nesta API</h2>
      <p>Eles chegam com a versão da API que registra cada rosário orado por quem tem conta. Depois do deploy, os números aparecem aqui.</p>
      <button type="button" class="op-btn op-btn--small" @click="load">Tentar de novo</button>
    </section>

    <section v-else-if="failed" class="op-state op-state--error" role="alert">
      <h2>Não foi possível ler os rosários orados</h2>
      <p>{{ errorText(state.error) }}</p>
      <button type="button" class="op-btn op-btn--small" @click="load">Tentar de novo</button>
    </section>

    <section v-else-if="empty" class="op-state">
      <h2>Sem dados ainda</h2>
      <p>Os rosários orados começam a chegar com a versão do app que os registra. Cada rosário orado por alguém com conta entra aqui, com quanto tempo levou e até onde chegou.</p>
    </section>

    <template v-else>
      <section class="op-grid" style="--op-min: 200px" aria-label="Resumo dos rosários">
        <OrdoMetricCard :loading="loading" :delta="deltas.sessions" :delta-label="previousLabel" title="Rosários orados" :value="fmt(totals?.sessions)" scope="period" :scope-label="shortPeriod" :subtitle="`${fmt(totals?.completed)} até a última conta`" />
        <OrdoMetricCard :loading="loading" :delta="deltas.people" :delta-label="previousLabel" title="Pessoas" :value="fmt(totals?.people)" scope="period" :scope-label="shortPeriod" :subtitle="`${decimal(totals?.per_person)} rosários por pessoa`" />
        <OrdoMetricCard :loading="loading" :delta="deltas.minutes" :delta-label="previousLabel" title="Tempo orando" :value="totalTimeText(totals?.minutes)" scope="period" :scope-label="shortPeriod" subtitle="somando todos os rosários" />
        <OrdoMetricCard :loading="loading" :delta="deltas.avg" :delta-label="previousLabel" title="Cada rosário" :value="minutesText(totals?.avg_minutes)" :subtitle="`em média · metade leva até ${minutesText(totals?.median_minutes)}`" />
        <OrdoMetricCard :loading="loading" :delta="deltas.completion" :delta-label="previousLabel" title="Chegam ao fim" :value="percent(completion)" subtitle="dos rosários começados" />
      </section>

      <section class="op-row">
        <OrdoChartCard :loading="loading" :skeleton-height="240" class="op-grow-2" eyebrow="Ritmo" :title="monthly ? 'Rosários orados por mês' : 'Rosários orados por dia'" :description="monthly ? 'Soma de rosários em cada mês.' : 'Contados pelo dia em que a pessoa começou a orar. Dias sem rosários aparecem como zero.'">
          <OrdoTrendChart :points="daily" unit="rosários" aria-label="Rosários orados no período" />
        </OrdoChartCard>
        <OrdoChartCard :loading="loading" :skeleton-height="220" class="op-grow-1" eyebrow="Até onde" title="Até onde as pessoas chegam" description="Rosários pela última conta alcançada." scope="period" :scope-label="shortPeriod">
          <OrdoBarList :items="progressItems" :thickness="6" />
        </OrdoChartCard>
      </section>

      <section class="op-card op-panel" aria-labelledby="rosarios-ranking">
        <div class="op-panel__head">
          <div class="op-panel__heading">
            <p class="op-eyebrow">Ranking</p>
            <h2 id="rosarios-ranking">Os rosários mais orados</h2>
            <p v-if="topShare">O primeiro reúne {{ topShare }}% dos rosários orados no período.</p>
            <p v-else>Os rosários do acervo e os que a comunidade publicou.</p>
          </div>
        </div>

        <div v-if="loading" class="op-skeleton" style="height: 220px" aria-hidden="true" />
        <p v-else-if="!ranking.length" class="op-empty">Nenhum rosário orado neste período.</p>
        <template v-else>
          <ul class="op-rlist op-rlist--plain op-only-narrow">
            <li v-for="(row, index) in narrowRows" :key="row.key" :class="{ 'is-private': row.private }">
              <div class="op-rlist__row">
                <span class="op-rank__n">{{ row.private ? '' : index + 1 }}</span>
                <span class="op-rlist__copy">
                  <strong>{{ row.label }}</strong>
                  <span v-if="row.community"><span class="op-tag op-tag--lifetime">da comunidade</span></span>
                  <small>{{ fmt(row.people) }} {{ row.people === 1 ? 'pessoa' : 'pessoas' }} · {{ percent(row.completion) }} até o fim · {{ minutesText(row.avgMinutes) }} em média<template v-if="row.note"> · {{ row.note }}</template></small>
                </span>
                <span class="op-rlist__value">{{ fmt(row.sessions) }}<small>{{ row.sessions === 1 ? 'vez' : 'vezes' }}</small></span>
              </div>
            </li>
          </ul>
          <button v-if="ranking.length > NARROW" type="button" class="op-link op-only-narrow" @click="showAll = !showAll">{{ showAll ? 'Mostrar menos' : `Ver os ${ranking.length}` }}</button>

          <div class="op-table-wrap op-only-wide">
            <table class="op-rank">
              <thead>
                <tr>
                  <th><span class="op-sr-only">Posição</span></th>
                  <th scope="col">Rosário</th>
                  <th scope="col" class="is-num">Vezes orado</th>
                  <th scope="col" class="op-rosary__share-head"><span class="op-sr-only">Parte do total</span></th>
                  <th scope="col" class="is-num">Pessoas</th>
                  <th scope="col" class="is-num">Até o fim</th>
                  <th scope="col" class="is-num">Tempo médio</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in ranking" :key="row.key" :class="{ 'is-private': row.private }">
                  <td class="op-rank__n">{{ row.private ? '' : index + 1 }}</td>
                  <td>
                    <span class="op-rank__name">
                      <span>
                        {{ row.label }}
                        <small v-if="row.note">{{ row.note }}</small>
                      </span>
                      <span v-if="row.community" class="op-tag op-tag--lifetime">da comunidade</span>
                    </span>
                  </td>
                  <td class="is-num"><strong>{{ fmt(row.sessions) }}</strong></td>
                  <td class="op-rosary__share"><span :style="{ width: `${Math.max(row.share * 100, row.sessions ? 2 : 0)}%` }" /></td>
                  <td class="is-num">{{ fmt(row.people) }}</td>
                  <td class="is-num">{{ percent(row.completion) }}</td>
                  <td class="is-num">{{ minutesText(row.avgMinutes) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>

      <section class="op-row">
        <OrdoChartCard :loading="loading" class="op-grow-2" eyebrow="Horário" title="A que horas se ora o rosário" :description="peakHour ? `Rosários pela hora em que começaram, no relógio de cada pessoa. O pico é ${peakHour.title.toLowerCase()}.` : 'Rosários pela hora em que começaram, no relógio de cada pessoa.'">
          <OrdoTrendChart :points="hours" variant="bars" unit="rosários" :height="180" aria-label="Rosários por hora do dia" />
        </OrdoChartCard>
        <OrdoChartCard :loading="loading" class="op-grow-1" eyebrow="Semana" title="Em que dia" :description="peakDay ? `${peakDay.title} é o dia de mais rosários.` : 'Rosários por dia da semana.'">
          <OrdoTrendChart :points="weekdays" variant="bars" unit="rosários" :height="180" aria-label="Rosários por dia da semana" />
        </OrdoChartCard>
      </section>

      <section class="op-grid" style="--op-min: 260px">
        <OrdoChartCard :loading="loading" eyebrow="Duração" title="Quanto tempo leva" description="Rosários pelo tempo orando, sem contar pausas." scope="period" :scope-label="shortPeriod">
          <OrdoBarList :items="durationItems" :thickness="6" />
        </OrdoChartCard>
        <OrdoChartCard :loading="loading" eyebrow="Acervo" title="Do acervo ou da pessoa" description="Rosários do catálogo do Ordo e os que cada pessoa montou.">
          <OrdoBarList :items="kindItems" :thickness="6" empty-message="Nenhum rosário neste período." />
        </OrdoChartCard>
        <OrdoChartCard :loading="loading" eyebrow="Onde" title="Onde se ora" description="Rosários pelo lugar em que foram orados.">
          <OrdoBarList :items="sourceItems" :thickness="6" empty-message="Nenhum rosário neste período." />
        </OrdoChartCard>
        <OrdoChartCard :loading="loading" eyebrow="Fim" title="Como terminam" description="O que encerrou cada rosário.">
          <OrdoBarList :items="endItems" :thickness="6" empty-message="Nenhum rosário neste período." />
        </OrdoChartCard>
      </section>
    </template>
  </div>
</template>
