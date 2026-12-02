<script setup lang="ts">
import OrdoIcon from './Icon.vue'
import OrdoSoonState from './SoonState.vue'
import { useOrdoApi } from '../../composables/useOrdoApi'
import { usePortalQuery } from '../../composables/usePortalQuery'
import { createReport, errorText } from '../../composables/useReport'
import type { RosaryWeek, RosaryWeeklyResponse } from '../../types/rosaryWeekly'
import {
  backToCalendar,
  filterChoices,
  isCurrentWeek,
  isEditableWeek,
  titleFor,
  usageLabel,
  weekRangeLabel
} from '../../utils/rosaryWeekly'

// Oração da semana: the rosary someone without Ordo+ may pray each week,
// besides the two that are always free. The API picks it from the liturgical
// calendar; a choice made here wins for that week, and "Voltar ao
// calendário" gives the week back. Past weeks only show how much it was
// prayed. The week whose picker is open lives in the URL (`semana=`), so a
// reload reopens it.
const api = useOrdoApi()
const query = usePortalQuery()
const report = createReport<RosaryWeeklyResponse>(() => api.fetchRosaryWeekly(), { lazy: false })
const state = report.state

const weeks = computed(() => state.data?.weeks || [])
const choices = computed(() => state.data?.choices || [])
const current = computed(() => state.data?.current_week_start || '')

const open = computed(() => query.values.value.semana || null)
const setOpen = (weekStart: string | null) => {
  query.set({ semana: weekStart })
  search.value = ''
}
const search = ref('')
const matches = computed(() => {
  const week = weeks.value.find(item => item.week_start === open.value)
  return filterChoices(choices.value, search.value, week?.slug)
})

// One write at a time; the last one comes back in a notice with Desfazer.
interface Notice { text: string; undo?: () => Promise<void> }
const busy = ref(false)
const notice = ref<Notice | null>(null)
const writeError = ref<string | null>(null)

const replaceWeek = (next: RosaryWeek) => {
  if (!state.data) return
  state.data = { ...state.data, weeks: state.data.weeks.map(week => week.week_start === next.week_start ? next : week) }
}

const run = async (write: () => Promise<void>) => {
  if (busy.value) return
  busy.value = true
  writeError.value = null
  try {
    await write()
  } catch (error) {
    writeError.value = errorText(error, 'Não foi possível salvar a escolha.') || 'Não foi possível salvar a escolha.'
  } finally {
    busy.value = false
  }
}

const restore = (before: RosaryWeek) => async () => {
  if (before.override_slug) replaceWeek(await api.setRosaryWeek(before.week_start, before.override_slug))
  else {
    await api.clearRosaryWeek(before.week_start)
    replaceWeek(backToCalendar(before, choices.value))
  }
  notice.value = { text: `${weekRangeLabel(before)}: voltou a ser ${titleFor(before.slug, choices.value, before.title)}.` }
}

const choose = (week: RosaryWeek, slug: string) => run(async () => {
  const before = { ...week }
  const saved = await api.setRosaryWeek(week.week_start, slug)
  replaceWeek({ ...saved, title: saved.title || titleFor(slug, choices.value) })
  setOpen(null)
  notice.value = { text: `${weekRangeLabel(week)}: ${titleFor(slug, choices.value, saved.title)}, escolhida à mão.`, undo: restore(before) }
})

const reset = (week: RosaryWeek) => run(async () => {
  const before = { ...week }
  await api.clearRosaryWeek(week.week_start)
  const next = backToCalendar(week, choices.value)
  replaceWeek(next)
  notice.value = { text: `${weekRangeLabel(week)}: de volta ao calendário (${next.title}).`, undo: restore(before) }
})

const undo = () => {
  const action = notice.value?.undo
  if (action) run(action)
}

onMounted(() => report.load())
</script>

<template>
  <section aria-label="Oração da semana" style="display: flex; flex-direction: column; gap: 14px">
    <div class="op-inline-note">
      <OrdoIcon name="info" :size="18" style="flex: 0 0 auto; margin-top: 1px; color: var(--op-action)" />
      <span>Quem não assina o Ordo+ pode orar o Rosário Tradicional, o da Disciplina e a oração da semana. A API escolhe a da semana pelo calendário litúrgico; uma escolha feita aqui vale para a semana inteira, de domingo a sábado, no app e no site.</span>
    </div>

    <OrdoSoonState v-if="state.soon" text="A API em uso ainda não tem a oração da semana. Até lá, o app e o site escolhem sozinhos pelo calendário." />

    <template v-else>
      <div v-if="notice" class="op-inline-note" role="status" data-weekly-notice>
        <OrdoIcon name="check" :size="18" />
        <span style="flex: 1">{{ notice.text }}</span>
        <button v-if="notice.undo" type="button" class="op-btn op-btn--small" :disabled="busy" @click="undo">Desfazer</button>
        <button type="button" class="op-icon-btn" aria-label="Fechar aviso" @click="notice = null"><OrdoIcon name="close" :size="16" /></button>
      </div>
      <p v-if="writeError" class="op-inline-error" role="alert">{{ writeError }}</p>
      <p v-if="errorText(state.error)" class="op-inline-error" role="alert">{{ errorText(state.error) }}</p>

      <div v-if="state.loading && !state.data" style="display: flex; flex-direction: column; gap: 10px">
        <span v-for="n in 5" :key="n" class="op-skeleton" style="height: 74px" />
      </div>

      <ol v-else-if="weeks.length" style="display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none">
        <li
          v-for="week in weeks"
          :key="week.week_start"
          class="op-card op-card--quiet"
          :data-week="week.week_start"
          :aria-current="isCurrentWeek(week, current) ? 'date' : undefined"
          :style="{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 18px', borderColor: isCurrentWeek(week, current) ? 'var(--op-action)' : undefined, opacity: isEditableWeek(week, current) ? 1 : 0.82 }"
        >
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px">
            <span style="min-width: 150px; font-size: 13.5px; font-weight: 600">{{ weekRangeLabel(week) }}</span>
            <span v-if="isCurrentWeek(week, current)" class="op-pill op-pill--info">Esta semana</span>
            <strong class="op-display" style="flex: 1 1 220px; font-size: 17px; font-weight: 600">{{ titleFor(week.slug, choices, week.title) }}</strong>
            <span class="op-pill" :class="week.source === 'override' ? 'op-pill--gold' : 'op-pill--quiet'">{{ week.source === 'override' ? 'Escolhida à mão' : 'Calendário' }}</span>
          </div>
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; font-size: 13px">
            <span class="op-faint">{{ usageLabel(week) || (isEditableWeek(week, current) && !isCurrentWeek(week, current) ? 'Ainda não começou' : '—') }}</span>
            <span v-if="week.source === 'override'" class="op-faint">Pelo calendário seria {{ titleFor(week.calendar_slug, choices) }}.</span>
            <span style="flex: 1" />
            <template v-if="isEditableWeek(week, current)">
              <button v-if="week.source === 'override'" type="button" class="op-link" :disabled="busy" @click="reset(week)">Voltar ao calendário</button>
              <button type="button" class="op-btn op-btn--small" :disabled="busy || !choices.length" :aria-expanded="open === week.week_start" @click="setOpen(open === week.week_start ? null : week.week_start)">
                {{ open === week.week_start ? 'Fechar' : 'Trocar' }}
              </button>
            </template>
          </div>

          <div v-if="open === week.week_start" style="display: flex; flex-direction: column; gap: 8px" data-weekly-picker>
            <label class="op-search">
              <span class="op-sr-only">Buscar rosário</span>
              <OrdoIcon name="search" :size="16" />
              <input v-model="search" class="op-field" type="search" placeholder="Buscar pelo nome, categoria ou endereço">
            </label>
            <ul v-if="matches.length" style="display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none">
              <li v-for="choice in matches" :key="choice.slug">
                <button type="button" class="op-btn op-btn--ghost op-btn--block" style="justify-content: space-between" :disabled="busy" @click="choose(week, choice.slug)">
                  <span>{{ choice.title }}</span>
                  <span class="op-faint" style="font-weight: 500">{{ choice.category || '' }}</span>
                </button>
              </li>
            </ul>
            <p v-else class="op-empty" style="margin: 0">Nenhum rosário com esse nome.</p>
          </div>
        </li>
      </ol>

      <p v-else-if="state.settled && !state.error" class="op-empty">Nenhuma semana para mostrar.</p>
      <p v-if="state.data && !choices.length" class="op-faint" style="margin: 0; font-size: 13px">O catálogo do CMS não respondeu, então não há como trocar agora. Tente de novo em alguns minutos.</p>
    </template>
  </section>
</template>
