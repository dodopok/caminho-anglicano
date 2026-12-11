<script setup lang="ts">
import OrdoSoonState from './SoonState.vue'
import { useAudioApi } from '../../composables/useAudioApi'
import { useAudioStore } from '../../composables/useAudioStore'
import { createReport, errorText } from '../../composables/useReport'
import { generatingActive, generatingRows } from '../../utils/audioProposals'
import type { AudioGeneratingResponse } from '../../types/audioProposals'

// "Gerando agora": per speech provider, the requests in use out of its five,
// who waits for one (today before the catalogue), whether the provider is
// answering or paused, and each generation with its pace and expected end.
// Rereads every 15 s only while something is generating and the tab is shown.
const props = defineProps<{ bump?: number }>()

const store = useAudioStore()
const api = useAudioApi()
const report = createReport<AudioGeneratingResponse>(() => api.fetchGenerating())

const load = () => report.load()
watch(() => store.refreshes.value, () => { void load() }, { flush: 'sync' })
watch(() => props.bump, () => { void load() })
onMounted(() => { if (store.refreshes.value) void load() })

const REREAD_MS = 15_000
let timer: ReturnType<typeof setInterval> | null = null
const active = computed(() => generatingActive(report.state.data))
watch(active, (value) => {
  if (timer) clearInterval(timer)
  timer = value
    ? setInterval(() => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void load() }, REREAD_MS)
    : null
})
onBeforeUnmount(() => { if (timer) clearInterval(timer) })

const rows = computed(() => generatingRows(report.state.data, store.bookName))
const loadError = computed(() => errorText(report.state.error))
const TONE: Record<string, string> = { ok: 'op-pill--ok', warn: 'op-pill--warn', danger: 'op-pill--danger', quiet: 'op-pill--quiet' }
</script>

<template>
  <section class="op-card op-panel op-audio-generating" aria-labelledby="audio-generating-title">
    <div class="op-panel__heading">
      <p class="op-eyebrow">Worker de áudio</p>
      <h3 id="audio-generating-title">Gerando agora</h3>
    </div>
    <OrdoSoonState v-if="report.state.soon" text="O andamento por provedor chega com a próxima versão da API." />
    <p v-else-if="loadError" class="op-inline-error" role="alert">{{ loadError }}</p>
    <p v-else-if="report.state.settled && !rows.length" class="op-empty">Nenhum provedor em uso.</p>

    <div class="op-audio-generating__grid">
      <div v-for="row in rows" :key="row.key" class="op-audio-generating__provider">
        <div class="op-between">
          <strong>{{ row.name }}</strong>
          <span class="op-pill" :class="TONE[row.breaker.tone]">{{ row.breaker.label }}</span>
        </div>
        <template v-if="row.slots && !row.stale">
          <div class="op-progress" role="img" :aria-label="row.slots.text"><span :style="{ width: `${row.slots.share * 100}%` }" /></div>
          <span class="op-metric__sub">{{ row.slots.text }}</span>
        </template>
        <span v-else class="op-metric__sub">Sem pedidos no último minuto</span>
        <span class="op-metric__sub">{{ row.waiting }}</span>
        <dl v-if="row.operations.length" class="op-statlist">
          <div v-for="operation in row.operations" :key="operation.key" class="op-statlist__row">
            <dt>
              <span>{{ operation.title }}</span>
              <small>{{ operation.detail }}</small>
              <div v-if="operation.progress !== null" class="op-progress" role="img" :aria-label="`${Math.round(operation.progress * 100)}% feito`"><span :style="{ width: `${operation.progress * 100}%` }" /></div>
            </dt>
            <dd>{{ operation.progress === null ? '—' : `${Math.round(operation.progress * 100)}%` }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>
