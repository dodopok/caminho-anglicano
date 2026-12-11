<script setup lang="ts">
import OrdoAudioGeneratingNow from './AudioGeneratingNow.vue'
import OrdoAudioProposals from './AudioProposals.vue'
import OrdoDeltaChip from './DeltaChip.vue'
import OrdoMetricCard from './MetricCard.vue'
import OrdoSoonState from './SoonState.vue'
import OrdoSparkline from './Sparkline.vue'
import { useAudioApi } from '../../composables/useAudioApi'
import { useAudioStore } from '../../composables/useAudioStore'
import { createReport, errorText } from '../../composables/useReport'
import { budgetCards, gapRows, languageHealth, healthPercent, type HealthTone, type LanguageHealth } from '../../utils/audioHealth'
import { number } from '../../utils/audio'
import type { AudioReadinessResponse } from '../../types/audio'
import type { AudioBudgetResponse, AudioHealthResponse } from '../../types/audioHealth'

// "Saúde do áudio", on top of the Áudio tab: per language, how many offices of
// the next days play whole and what readers really met when opening one; what
// was missing, in at most ten groups; and what narration spends. Only
// aggregates: never a list of offices or readers.
const store = useAudioStore()
const api = useAudioApi()

const health = createReport<AudioHealthResponse>(() => api.fetchHealth(14))
const budget = createReport<AudioBudgetResponse>(() => api.fetchBudget())
const week = createReport<AudioReadinessResponse>(() => api.fetchReadiness(7))

// Read with the tab's first load and its refresh button; opened again later,
// the section reads at once.
const load = () => Promise.all([health.load(), budget.load(), week.load()])
watch(() => store.refreshes.value, () => { void load() }, { flush: 'sync' })
onMounted(() => { if (store.refreshes.value) void load() })

const month = computed(() => store.readinessDays.value === 28 ? store.readiness.data : null)
const languages = computed<LanguageHealth[]>(() => languageHealth(week.state.data, month.value, health.state.data))
const groups = computed(() => gapRows(health.state.data?.gaps.groups))
const rest = computed(() => health.state.data?.gaps.rest || null)
const hiddenGroups = computed(() => Math.max((health.state.data?.gaps.total_groups || 0) - groups.value.length, 0))
const providers = computed(() => budgetCards(budget.state.data))

const readinessSoon = computed(() => week.state.settled && !week.state.loading && !week.state.data?.languages)
const loadingTiles = computed(() => !week.state.settled || !health.state.settled)
const healthError = computed(() => errorText(health.state.error))
const budgetError = computed(() => errorText(budget.state.error))

// An approval queues generations: "Gerando agora" reads again at once.
const approvals = ref(0)

const DOT: Record<HealthTone, string> = { ok: '', warn: 'op-dot--warn', danger: 'op-dot--danger', quiet: 'op-dot--quiet' }
const TONE_WORD: Record<HealthTone, string> = { ok: 'no ponto', warn: 'atenção', danger: 'abaixo do esperado', quiet: 'sem medida' }

const playableValue = (row: LanguageHealth) => row.playable7 === null ? '—' : healthPercent(row.playable7).replace('%', '')
const playableLine = (row: LanguageHealth) => {
  if (row.playable7 === null) return readinessSoon.value ? 'Ofícios tocáveis: em breve' : 'Ainda sem a conta da noite'
  const parts = [`dos ofícios dos próximos 7 dias tocam inteiros`]
  if (row.playable28 !== null) parts.push(`28 dias: ${healthPercent(row.playable28)}`)
  return parts.join(' · ')
}
const stack = (row: LanguageHealth) => {
  const total = row.openings || 1
  return [
    { key: 'complete', width: row.counts.complete / total * 100, label: `${number(row.counts.complete)} completas` },
    { key: 'partial', width: row.counts.partial / total * 100, label: `${number(row.counts.partial)} parciais` },
    { key: 'unavailable', width: row.counts.unavailable / total * 100, label: `${number(row.counts.unavailable)} sem áudio` }
  ]
}

const worstPairs = computed(() => languages.value
  .flatMap(row => row.pairs.map(pair => ({ ...pair, missed: pair.openings - pair.complete })))
  .sort((left, right) => right.missed - left.missed)
  .slice(0, 5))
</script>

<template>
  <section class="op-section op-audio-health" aria-labelledby="audio-health-title">
    <div class="op-section__head">
      <h2 id="audio-health-title">Saúde do áudio</h2>
      <p>Por idioma: o que toca inteiro nos próximos dias e o que os leitores encontraram nos últimos 14 dias.</p>
    </div>

    <section class="op-tiles" aria-label="Saúde por idioma">
      <template v-if="loadingTiles">
        <OrdoMetricCard v-for="index in 3" :key="index" title="Idioma" value="" loading />
      </template>
      <OrdoMetricCard
        v-for="row in languages"
        v-else
        :key="row.language"
        :title="row.label"
        :value="playableValue(row)"
        :unit="row.playable7 === null ? undefined : '%'"
        :subtitle="playableLine(row)"
      >
        <template #badge><span class="op-dot" :class="DOT[row.tone]" role="img" :aria-label="TONE_WORD[row.tone]" /></template>
        <div class="op-audio-health__opened">
          <template v-if="row.openings">
            <span class="op-audio-health__line">
              <strong>{{ healthPercent(row.complete) }}</strong> das {{ number(row.openings) }} aberturas com áudio completo
            </span>
            <OrdoDeltaChip v-if="row.delta" :delta="row.delta" label="14 dias anteriores" />
            <div class="op-audio-health__stack" role="img" :aria-label="stack(row).map(part => part.label).join(', ')">
              <span v-for="part in stack(row)" :key="part.key" :class="`is-${part.key}`" :style="{ width: `${part.width}%` }" />
            </div>
            <span class="op-metric__sub">{{ stack(row).map(part => part.label).join(' · ') }}</span>
            <OrdoSparkline v-if="row.trend.length > 1" :values="row.trend" :height="28" />
          </template>
          <span v-else-if="health.state.soon" class="op-metric__sub">Aberturas reais: em breve</span>
          <span v-else class="op-metric__sub">Nenhuma abertura com narração no período</span>
          <span v-if="row.readersNotMeasured" class="op-metric__sub">{{ number(row.readersNotMeasured) }} leitores em Bíblias fora da conta da noite</span>
        </div>
      </OrdoMetricCard>
      <OrdoSoonState
        v-if="!loadingTiles && !languages.length"
        :text="readinessSoon && health.state.soon ? 'Os números por idioma chegam com a próxima versão da API.' : 'Ainda não há ofícios contados nem aberturas registradas.'"
      />
    </section>

    <!-- What the coming days miss, priced; nothing is bought until approved. -->
    <OrdoAudioProposals @approved="approvals += 1" />

    <!-- On a phone the budget comes before the gaps (CSS order), and the gaps
         are a list instead of the table. -->
    <div class="op-row">
      <section class="op-card op-panel op-grow-2 op-audio-health__gaps" aria-labelledby="audio-health-gaps">
        <div class="op-panel__heading">
          <p class="op-eyebrow">Últimos 14 dias</p>
          <h3 id="audio-health-gaps">O que faltou, por causa</h3>
          <p>Cada grupo soma as aberturas que perderam algum trecho; os caracteres estimam o que custaria narrar.</p>
        </div>
        <OrdoSoonState v-if="health.state.soon" text="As faltas agrupadas chegam com a próxima versão da API." />
        <p v-else-if="healthError" class="op-inline-error" role="alert">{{ healthError }}</p>
        <p v-else-if="health.state.settled && !groups.length" class="op-empty">Nenhuma abertura perdeu trecho no período.</p>
        <template v-else-if="groups.length">
          <div class="op-table-wrap op-only-wide">
            <table class="op-table">
              <thead>
                <tr><th>Causa</th><th>Onde</th><th class="is-num">Aberturas</th><th class="is-num">Caracteres</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in groups" :key="row.key">
                  <th scope="row">
                    {{ row.cause }} <span v-if="row.needsCode" class="op-pill op-pill--quiet">precisa de código</span>
                    <small>{{ row.books }}</small>
                  </th>
                  <td>{{ row.where }}<small>{{ row.language }}</small></td>
                  <td class="is-num">{{ row.openings }}</td>
                  <td class="is-num">{{ row.characters }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <dl class="op-statlist op-only-narrow">
            <div v-for="row in groups" :key="row.key" class="op-statlist__row">
              <dt>
                <span>{{ row.cause }} · {{ row.where }}</span>
                <small>{{ row.language }} · {{ row.books }}<template v-if="row.needsCode"> · precisa de código</template></small>
              </dt>
              <dd>{{ row.openings }}<small class="op-faint"> · {{ row.characters }} car.</small></dd>
            </div>
          </dl>
          <p v-if="hiddenGroups && rest" class="op-faint" style="margin: 0; font-size: 13px">
            Mais {{ hiddenGroups }} {{ hiddenGroups === 1 ? 'grupo' : 'grupos' }} menores: {{ number(rest.openings) }} aberturas.
          </p>
          <h4 v-if="worstPairs.length" class="op-statlist__title" style="margin-top: 6px">Onde mais faltou</h4>
          <dl v-if="worstPairs.length" class="op-statlist">
            <div v-for="pair in worstPairs" :key="`${pair.prayer_book_code}|${pair.bible_version}`" class="op-statlist__row">
              <dt><span>{{ pair.name }}</span><small>{{ pair.bible_version.toUpperCase() }}</small></dt>
              <dd>{{ number(pair.missed) }}<small class="op-faint"> de {{ number(pair.openings) }} sem áudio completo</small></dd>
            </div>
          </dl>
        </template>
      </section>

      <section class="op-card op-panel op-grow-1 op-audio-health__budget" aria-labelledby="audio-health-budget">
        <div class="op-panel__heading">
          <p class="op-eyebrow">{{ budget.state.data ? `Mês ${budget.state.data.month.slice(5)}/${budget.state.data.month.slice(0, 4)}` : 'Este mês' }}</p>
          <h3 id="audio-health-budget">Orçamento</h3>
        </div>
        <OrdoSoonState v-if="budget.state.soon" text="O saldo e o gasto do mês chegam com a próxima versão da API." />
        <p v-else-if="budgetError" class="op-inline-error" role="alert">{{ budgetError }}</p>
        <div v-for="card in providers" :key="card.key" class="op-audio-health__provider">
          <div class="op-between">
            <span><strong>{{ card.name }}</strong> <span v-if="card.languages" class="op-faint">· {{ card.languages }}</span></span>
            <span class="op-dot op-dot--small" :class="DOT[card.tone]" aria-hidden="true" />
          </div>
          <span><strong class="op-display">{{ card.value }}</strong> <span class="op-faint">{{ card.unit }}</span></span>
          <span v-for="line in card.lines" :key="line" class="op-metric__sub">{{ line }}</span>
          <template v-if="card.cap">
            <div class="op-progress" role="img" :aria-label="card.cap.text"><span :style="{ width: `${card.cap.share * 100}%` }" /></div>
            <span class="op-metric__sub">{{ card.cap.text }}</span>
          </template>
        </div>
      </section>
    </div>

    <OrdoAudioGeneratingNow :bump="approvals" />
  </section>
</template>
