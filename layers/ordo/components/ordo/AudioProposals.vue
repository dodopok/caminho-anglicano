<script setup lang="ts">
import OrdoSoonState from './SoonState.vue'
import { useAudioApi } from '../../composables/useAudioApi'
import { useAudioStore } from '../../composables/useAudioStore'
import { createReport, errorText } from '../../composables/useReport'
import { proposalCards, type ProposalCard } from '../../utils/audioProposals'
import { plural } from '../../utils/audio'
import type { AudioProposalApproval, AudioProposalsResponse } from '../../types/audioProposals'

// "Propostas", in "Saúde do áudio": what the coming days miss, already priced,
// one card per language and week. Nothing is narrated until the owner
// approves a card here; adjusting chooses the stretches and the margin of
// the cap, dismissing closes it for the week.
const emit = defineEmits<{ approved: [] }>()

const store = useAudioStore()
const api = useAudioApi()
const report = createReport<AudioProposalsResponse>(() => api.fetchProposals())

const load = () => report.load()
watch(() => store.refreshes.value, () => { void load() }, { flush: 'sync' })
onMounted(() => { if (store.refreshes.value) void load() })

const cards = computed(() => proposalCards(report.state.data))
const loadError = computed(() => errorText(report.state.error))

const busy = ref<number | 'refresh' | null>(null)
const notes = reactive<Record<number, string>>({})
const errors = reactive<Record<number, string>>({})
const editing = ref<number | null>(null)
const chosen = ref<string[]>([])
const margin = ref(0.1)
const MARGINS = [0, 0.1, 0.2, 0.3]

async function act<T> (card: ProposalCard, action: () => Promise<T>, done: (result: T) => string) {
  if (busy.value) return
  busy.value = card.id
  errors[card.id] = ''
  try {
    const result = await action()
    notes[card.id] = done(result)
    editing.value = null
    await load()
  } catch (error) {
    errors[card.id] = errorText(error, 'Não foi possível concluir. Tente de novo.') || 'Não foi possível concluir.'
  } finally {
    busy.value = null
  }
}

const approve = (card: ProposalCard) => act(card, () => api.approveProposal(card.id), (result: AudioProposalApproval) => {
  const created = (result?.operations || []).filter(row => row.status === 'created').length
  emit('approved')
  return `${plural(created, 'geração', 'gerações')} na fila. Acompanhe em "Gerando agora".`
})

const dismiss = (card: ProposalCard) => act(card, () => api.dismissProposal(card.id), () => 'Dispensada nesta semana.')

const edit = (card: ProposalCard) => {
  editing.value = editing.value === card.id ? null : card.id
  chosen.value = card.items.filter(item => item.included).map(item => item.key)
  margin.value = card.margin
}

const saveAdjust = (card: ProposalCard) =>
  act(card, () => api.adjustProposal(card.id, { included_keys: chosen.value, margin: margin.value }), () => 'Ajuste salvo.')

const rebuild = async () => {
  if (busy.value) return
  busy.value = 'refresh'
  try {
    await report.load(() => api.refreshProposals())
  } finally {
    busy.value = null
  }
}

const DOT: Record<string, string> = { ok: 'op-pill--ok', warn: 'op-pill--warn', danger: 'op-pill--danger', quiet: 'op-pill--quiet' }
</script>

<template>
  <section class="op-card op-panel op-audio-proposals" aria-labelledby="audio-proposals-title">
    <div class="op-panel__head">
      <div class="op-panel__heading">
        <p class="op-eyebrow">Nada é gerado sem aprovação</p>
        <h3 id="audio-proposals-title">Propostas</h3>
        <p>O que falta nos próximos dias, por idioma e semana, na ordem de quem vai ouvir primeiro.</p>
      </div>
      <button v-if="!report.state.soon" type="button" class="op-btn op-btn--small op-btn--ghost" :disabled="busy !== null" @click="rebuild">
        {{ busy === 'refresh' ? 'Refazendo…' : 'Refazer agora' }}
      </button>
    </div>

    <OrdoSoonState v-if="report.state.soon" text="As propostas chegam com a próxima versão da API." />
    <p v-else-if="loadError" class="op-inline-error" role="alert">{{ loadError }}</p>
    <p v-else-if="report.state.settled && !cards.open.length" class="op-empty">Nenhuma proposta aberta: os próximos dias não pedem compra agora.</p>

    <article v-for="card in cards.open" :key="card.id" class="op-audio-proposal">
      <div class="op-between">
        <div>
          <p class="op-eyebrow">{{ card.eyebrow }}</p>
          <h4>{{ card.title }}</h4>
        </div>
        <span class="op-pill" :class="DOT[card.status.tone]">{{ card.status.label }}</span>
      </div>

      <dl class="op-kv op-audio-proposal__figures">
        <div v-for="figure in card.figures" :key="figure.label">
          <dt>{{ figure.label }}</dt>
          <dd>{{ figure.value }} <small v-if="figure.unit">{{ figure.unit }}</small></dd>
        </div>
      </dl>

      <dl v-if="editing !== card.id" class="op-statlist">
        <div v-for="item in card.items" :key="item.key" class="op-statlist__row" :class="{ 'is-attention': item.waiting, 'is-out': !item.included }">
          <dt><span>{{ item.title }}</span><small>{{ item.span }}<template v-if="item.note"> · {{ item.note }}</template></small></dt>
          <dd>{{ item.characters }}<small class="op-faint"> · {{ item.readers }}</small></dd>
        </div>
      </dl>
      <fieldset v-else class="op-audio-proposal__adjust">
        <legend class="op-sr-only">Trechos desta proposta</legend>
        <label v-for="item in card.items" :key="item.key" class="op-audio-proposal__choice">
          <input v-model="chosen" type="checkbox" :value="item.key">
          <span><strong>{{ item.title }}</strong><small>{{ item.span }} · {{ item.characters }} · {{ item.readers }}</small></span>
        </label>
        <label class="op-label">
          Folga no teto de cada geração
          <select v-model.number="margin" class="op-field">
            <option v-for="value in MARGINS" :key="value" :value="value">{{ Math.round(value * 100) }}%</option>
          </select>
        </label>
      </fieldset>

      <p v-if="card.waiting" class="op-faint op-audio-proposal__waiting">{{ card.waiting }}. Entram quando o saldo do mês permitir.</p>
      <p v-if="notes[card.id]" class="op-inline-note" role="status">{{ notes[card.id] }}</p>
      <p v-if="errors[card.id]" class="op-inline-error" role="alert">{{ errors[card.id] }}</p>

      <div class="op-audio-proposal__actions">
        <template v-if="editing === card.id">
          <button type="button" class="op-btn op-btn--primary" :disabled="busy !== null" @click="saveAdjust(card)">{{ busy === card.id ? 'Salvando…' : 'Salvar ajuste' }}</button>
          <button type="button" class="op-btn" :disabled="busy !== null" @click="editing = null">Voltar</button>
        </template>
        <template v-else>
          <button v-if="card.approve" type="button" class="op-btn op-btn--primary" :disabled="busy !== null" @click="approve(card)">{{ busy === card.id ? 'Aprovando…' : card.approve }}</button>
          <button type="button" class="op-btn" :disabled="busy !== null" @click="edit(card)">Ajustar</button>
          <button type="button" class="op-btn op-btn--ghost" :disabled="busy !== null" @click="dismiss(card)">Dispensar</button>
        </template>
      </div>
    </article>

    <template v-if="cards.decided.length">
      <h4 class="op-statlist__title">Decididas</h4>
      <dl class="op-statlist">
        <div v-for="card in cards.decided" :key="card.id" class="op-statlist__row">
          <dt><span>{{ card.title }}</span><small>{{ card.eyebrow }}</small></dt>
          <dd><span class="op-faint">{{ card.decided }}</span><p v-if="notes[card.id]" class="op-faint" role="status">{{ notes[card.id] }}</p></dd>
        </div>
      </dl>
    </template>

  </section>
</template>
