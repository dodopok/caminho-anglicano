<script setup lang="ts">
import { KINDS } from '../lib/labels'
import type { InboxKind } from '../lib/types'

const props = defineProps<{ kind: InboxKind, total: number }>()
const shown = useCountUp(() => props.total)
const TEXT: Record<InboxKind, string> = { report: 'Alguém viu algo errado', church: 'Igrejas para publicar', message: 'Pedidos, sugestões e listas' }
</script>

<template>
  <NuxtLink :to="{ path: `${PANEL_PATH}/caixa`, query: { tipo: kind } }" class="pn-pending" :class="{ 'is-clear': !total }">
    <PnIcon :name="KINDS[kind].icon" />
    <b>{{ shown }}</b>
    <span>{{ KINDS[kind].many }}<small>{{ total ? TEXT[kind] : 'Tudo em dia' }}</small></span>
    <PnIcon name="next" />
  </NuxtLink>
</template>
