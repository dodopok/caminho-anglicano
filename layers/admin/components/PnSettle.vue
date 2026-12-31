<script setup lang="ts">
import type { InboxRef } from '../lib/types'

/** Resolver ou descartar sem mudar nenhuma igreja. Descartar pede só um toque no motivo. */
const props = defineProps<{ items: InboxRef[], resolve?: string, /** Não há o que publicar: resolver é o próximo passo. */ done?: boolean }>()
const emit = defineEmits<{ settled: [ids: string[]] }>()
const { notify, undo } = usePanel()
const choosing = ref(false)
const note = ref('')
const busy = ref(false)
/** O que descartar: tudo, ou só um dos avisos. */
const target = shallowRef<InboxRef[]>([])
function discard(items: InboxRef[] = props.items) {
  target.value = items
  note.value = ''
  choosing.value = true
}
defineExpose({ discard })
const REASONS = ['Já estava certo', 'Falta informação para corrigir', 'Não consegui confirmar', 'Repetido', 'Teste ou propaganda']
async function mark(status: 'approved' | 'rejected', reason: string | null) {
  if (busy.value) return
  busy.value = true
  const items = (status === 'approved' ? props.items : target.value).map(({ source, id }) => ({ source, id }))
  try {
    const { events } = await panelApi<{ events: number[] }>('inbox/mark', { method: 'POST', body: { items, status, note: reason?.trim() || null } })
    choosing.value = false
    const word = status === 'approved' ? 'Resolvido' : 'Descartado'
    notify(items.length > 1 ? `${items.length} avisos ${word.toLowerCase()}s.` : `${word}.`, events.length ? { action: { label: 'Desfazer', run: () => void undo(events) } } : {})
    emit('settled', items.map(({ id }) => id))
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="pn-actions">
    <button type="button" class="bt p3" @click="discard()"><PnIcon name="cross" />{{ items.length > 1 ? `Descartar os ${items.length}` : 'Descartar' }}</button>
    <button type="button" :class="['bt', done ? 'p1' : 'p3']" :disabled="busy" @click="mark('approved', null)"><PnIcon name="check" />{{ resolve ?? (items.length > 1 ? `Resolver os ${items.length} sem mudar nada` : 'Resolver sem mudar nada') }}</button>
    <PnSheet :open="choosing" :title="target.length > 1 ? `Por que descartar os ${target.length}?` : 'Por que descartar?'" @close="choosing = false">
      <ul class="pn-reasons"><li v-for="reason in REASONS" :key="reason"><button type="button" :disabled="busy" @click="mark('rejected', reason)">{{ reason }}<PnIcon name="next" /></button></li></ul>
      <form class="pn-other" @submit.prevent="note.trim() && mark('rejected', note)"><label class="pn-field pn-grow"><span>Outro motivo</span><input v-model="note" maxlength="300" /></label><button type="submit" class="bt p2" :disabled="busy || !note.trim()">Descartar</button></form>
    </PnSheet>
  </div>
</template>
