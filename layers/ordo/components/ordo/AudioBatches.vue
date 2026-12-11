<script setup lang="ts">
import OrdoIcon from './Icon.vue'
import OrdoLocBadge from './LocBadge.vue'
import { useAudioApi } from '../../composables/useAudioApi'
import { useAudioStore } from '../../composables/useAudioStore'
import { errorText, isNotDeployed } from '../../composables/useReport'
import { isSessionError } from '../../types/dashboard'
import { number, runProgress, runStatus, usd } from '../../utils/audio'
import { BATCH_STATUS, batchProgress, batchTitle } from '../../utils/audioBatch'
import type { AudioBatch, AudioRun } from '../../types/audio'

// The generations of several books at once, above the runs: each batch with
// its books in the order they run and where each one stands. A book opens
// beside the list like any run; the batch is cancelled as a whole.
const store = useAudioStore()
const api = useAudioApi()

const SHOWN = 3
const batches = ref<AudioBatch[]>([])
const available = ref(true)
const error = ref<string | null>(null)
const busy = ref<number | null>(null)
const showAll = ref(false)

const load = async () => {
  try {
    batches.value = (await api.fetchBatches()).batches || []
    available.value = true
    error.value = null
  } catch (caught) {
    if (isNotDeployed(caught)) available.value = false
    else if (!isSessionError(caught)) error.value = errorText(caught) || 'Não foi possível ler os lotes.'
  }
}
onMounted(load)
watch(() => store.tick.value, () => { void load() })

// The batch asked for in the URL first, then the ones still going, then the latest.
const ordered = computed(() => {
  const chosen = String(store.batchId.value || '')
  const live = (batch: AudioBatch) => batch.status === 'running' || batch.status === 'queued'
  return [...batches.value].sort((a, b) =>
    Number(String(b.id) === chosen) - Number(String(a.id) === chosen)
    || Number(live(b)) - Number(live(a))
    || b.id - a.id)
})
const visible = computed(() => showAll.value ? ordered.value : ordered.value.slice(0, SHOWN))

const cancel = async (batch: AudioBatch) => {
  if (busy.value) return
  const left = (batch.counts.queued || 0) + (batch.counts.running || 0)
  if (!window.confirm(`Cancelar o lote? ${number(left)} ${left === 1 ? 'livro para' : 'livros param'}; os clips já salvos ficam e nada mais é comprado.`)) return
  busy.value = batch.id
  try {
    const response = await api.cancelBatch(batch.id)
    batches.value = batches.value.map(item => item.id === batch.id ? response.batch : item)
    response.batch.operations.forEach(run => store.track(run))
  } catch (caught) {
    error.value = errorText(caught) || 'Não foi possível cancelar o lote.'
  } finally {
    busy.value = null
  }
}

const open = (run: AudioRun) => store.setParams({ execucao: String(run.id) })
const statusOf = (run: AudioRun) => runStatus(run)
const progressOf = (run: AudioRun) => run.status === 'running' ? runProgress(run) : null
const costText = (batch: AudioBatch) => {
  const cost = batch.cost
  if (!cost || !cost.by_provider.some(row => row.characters)) return ''
  const paid = cost.by_provider.filter(row => row.usd)
  const text = paid.length ? usd(cost.usd) : 'grátis'
  return cost.estimated ? `gerar custaria ≈ ${text}` : text
}
</script>

<template>
  <section v-if="available && (batches.length || error)" class="op-card op-panel" aria-label="Lotes">
    <div class="op-panel__head">
      <div class="op-panel__heading">
        <p class="op-eyebrow">Vários livros</p>
        <h3>Lotes</h3>
        <p>Os livros de um lote rodam um depois do outro: o próximo começa quando o anterior termina.</p>
      </div>
      <button v-if="ordered.length > SHOWN" type="button" class="op-link" @click="showAll = !showAll">{{ showAll ? 'Ver menos' : `Ver os ${ordered.length}` }}</button>
    </div>
    <p v-if="store.batchNotice.value" class="op-inline-note" role="status"><OrdoIcon name="info" :size="18" />Fora do lote — {{ store.batchNotice.value }}</p>
    <p v-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }}</p>

    <article v-for="batch in visible" :key="batch.id" class="batch" :class="{ 'is-chosen': String(batch.id) === String(store.batchId.value) }">
      <header class="batch__head">
        <div class="batch__title">
          <strong>{{ batchTitle(batch) }}</strong>
          <span class="op-pill" :class="BATCH_STATUS[batch.status]?.tone">{{ BATCH_STATUS[batch.status]?.label || batch.status }}</span>
        </div>
        <div class="batch__side">
          <span class="op-faint">Lote {{ batch.id }} · {{ batchProgress(batch) }}</span>
          <strong v-if="costText(batch)" class="batch__cost">{{ costText(batch) }}</strong>
          <button v-if="batch.actions?.cancel" type="button" class="op-btn op-btn--small op-btn--ghost" :disabled="busy === batch.id" @click="cancel(batch)">{{ busy === batch.id ? 'Cancelando…' : 'Cancelar lote' }}</button>
        </div>
      </header>
      <ol class="batch__books">
        <li v-for="run in batch.operations" :key="run.id">
          <button type="button" class="batch__book" :aria-current="String(run.id) === store.runId.value || undefined" @click="open(run)">
            <span class="batch__n">{{ run.batch?.position || '' }}</span>
            <span class="batch__name">{{ store.bookName(run.prayer_book_code) }} <OrdoLocBadge :code="run.prayer_book_code" /></span>
            <span class="batch__state">
              <span v-if="progressOf(run) !== null" class="op-faint">{{ progressOf(run) }}%</span>
              <span class="op-pill" :class="`op-pill--${statusOf(run).tone}`">{{ statusOf(run).label }}</span>
            </span>
          </button>
        </li>
      </ol>
    </article>
  </section>
</template>

<style scoped>
.batch { display: flex; flex-direction: column; gap: 10px; padding: 14px 0 4px; border-top: 1px solid var(--op-hair-soft); }
.batch.is-chosen .batch__title strong { color: var(--op-action-hover); }
.batch__head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 16px; }
.batch__title { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.batch__title strong { font-size: 15px; }
.batch__side { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 12px; font-size: 13px; }
.batch__cost { font-family: var(--op-font-display); font-size: 17px; }
.batch__books { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
.batch__book { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 8px 10px; border: 1px solid var(--op-hair); border-radius: 10px; background: var(--op-paper); color: var(--op-ink); cursor: pointer; text-align: left; }
.batch__book:hover { border-color: rgba(23, 84, 207, .4); }
.batch__book[aria-current="true"] { border-color: var(--op-action); background: var(--op-wash); }
.batch__book:focus-visible { outline: 2px solid var(--op-action); outline-offset: 2px; }
.batch__n { flex: 0 0 auto; width: 18px; color: var(--op-ink-faint); font-size: 12px; font-variant-numeric: tabular-nums; }
.batch__name { display: inline-flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; font-size: 13.5px; font-weight: 600; }
.batch__state { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 6px; font-size: 12px; }
@media (max-width: 560px) {
  .batch__books { grid-template-columns: 1fr; }
  .batch__side { justify-content: flex-start; }
}
</style>
