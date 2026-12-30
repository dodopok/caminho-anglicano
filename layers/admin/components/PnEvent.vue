<script setup lang="ts">
import { EVENTS, POSITIONS } from '../lib/labels'
import type { HistoryPage } from '../lib/types'

/** Uma linha do histórico, com o desfazer. */
const props = defineProps<{ event: HistoryPage['items'][number], bare?: boolean }>()
const { undo, ask } = usePanel()
const FIELDS: Record<string, string> = {
  name: 'nome', address: 'endereço', area: 'bairro', city: 'cidade', region: 'estado', postalCode: 'CEP', lat: 'ponto no mapa', services: 'horários', links: 'contato', clergy: 'clero', description: 'descrição',
  languages: 'idiomas', books: 'livro', features: 'estrutura', organization: 'jurisdição', diocese: 'diocese', closed: 'situação', unchecked: 'conferência', sameAs: 'repetida',
}
const what = computed(() => {
  if (props.event.kind === 'created') return ''
  const { patch = {}, answers = {} } = props.event.changes
  return [...Object.keys(patch).flatMap((key) => FIELDS[key] ?? []), ...Object.keys(answers).map((id) => POSITIONS.find((topic) => topic.id === id)?.label.toLowerCase() ?? id)].join(', ')
})
const ICONS = { edited: 'copy', created: 'church', hidden: 'hidden', restored: 'eye', profile: 'balance', resolved: 'check', dismissed: 'cross' } as const
async function onUndo() {
  if (await ask({ title: 'Desfazer esta mudança?', text: 'Tudo volta a ser como era antes dela, inclusive o aviso, que volta para a caixa.', yes: 'Desfazer' })) await undo(props.event.id)
}
</script>

<template>
  <li class="pn-event" :class="[`is-${event.kind}`, { 'is-undone': event.undoneAt }]">
    <i><PnIcon :name="ICONS[event.kind]" /></i>
    <div>
      <p><b>{{ EVENTS[event.kind] }}</b><template v-if="what">: {{ what }}</template></p>
      <p v-if="!bare && event.church"><NuxtLink :to="`${PANEL_PATH}/igrejas/${event.church.slug}`">{{ event.church.name }}</NuxtLink></p>
      <p v-else-if="!bare && event.organization"><NuxtLink :to="`${PANEL_PATH}/jurisdicoes/${event.organization.slug}`">{{ event.organization.names.pt }}</NuxtLink></p>
      <p v-if="event.note" class="mut">“{{ event.note }}”</p>
      <small class="mut"><time :datetime="event.at" :title="exactTime(event.at)">{{ ago(event.at) }}</time><template v-if="event.undoneAt">, desfeita</template><template v-if="event.inbox && !bare"> · <NuxtLink :to="`${PANEL_PATH}/caixa/${event.inbox.id}`">ver o pedido</NuxtLink></template></small>
    </div>
    <button v-if="!event.undoneAt" type="button" class="pn-round" aria-label="Desfazer" title="Desfazer" @click="onUndo"><PnIcon name="undo" /></button>
  </li>
</template>
