<script setup lang="ts">
import type { InboxRef } from '../lib/types'

/** Resolver ou descartar sem mudar nenhuma igreja. Descartar pede só um toque no motivo. */
const props = defineProps<{ item: InboxRef, resolve?: string }>()
const emit = defineEmits<{ settled: [] }>()
const { notify, undo } = usePanel()
const choosing = ref(false)
const note = ref('')
const busy = ref(false)
const REASONS = ['Já estava certo', 'Falta informação para corrigir', 'Não consegui confirmar', 'Repetido', 'Teste ou propaganda']
async function mark(status: 'approved' | 'rejected', reason: string | null) {
  if (busy.value) return
  busy.value = true
  try {
    const { events } = await panelApi<{ events: number[] }>('inbox/mark', { method: 'POST', body: { items: [{ source: props.item.source, id: props.item.id }], status, note: reason?.trim() || null } })
    choosing.value = false
    notify(status === 'approved' ? 'Resolvido.' : 'Descartado.', events[0] ? { action: { label: 'Desfazer', run: () => void undo(events[0]!) } } : {})
    emit('settled')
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
    <button type="button" class="bt p3" @click="choosing = true"><PnIcon name="cross" />Descartar</button>
    <button type="button" class="bt p3" :disabled="busy" @click="mark('approved', null)"><PnIcon name="check" />{{ resolve ?? 'Resolver sem mudar nada' }}</button>
    <PnSheet :open="choosing" title="Por que descartar?" @close="choosing = false">
      <ul class="pn-reasons"><li v-for="reason in REASONS" :key="reason"><button type="button" :disabled="busy" @click="mark('rejected', reason)">{{ reason }}<PnIcon name="next" /></button></li></ul>
      <form class="pn-other" @submit.prevent="note.trim() && mark('rejected', note)"><label class="pn-field pn-grow"><span>Outro motivo</span><input v-model="note" maxlength="300" /></label><button type="submit" class="bt p2" :disabled="busy || !note.trim()">Descartar</button></form>
    </PnSheet>
  </div>
</template>
