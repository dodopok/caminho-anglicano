<script setup lang="ts">
const { contribution, openAdd, openAddMany, close } = useChurchContribution()

// Na janela do navegador, e não na caixa: depois de enviar, o foco pode sair dela
function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}
onMounted(() => window.addEventListener('keydown', closeOnEscape))
onBeforeUnmount(() => window.removeEventListener('keydown', closeOnEscape))

const report = computed(() => contribution.value?.kind === 'report' ? contribution.value : null)
</script>

<template>
  <div>
    <AddChurchModal
      :is-open="contribution?.kind === 'add'"
      @close="close"
      @many="openAddMany"
    />
    <AddBulkChurchesModal
      :is-open="contribution?.kind === 'add-many'"
      @close="close"
    />
    <ChurchReportModal
      :is-open="!!report"
      :church="report?.church || null"
      :field="report?.field || null"
      @close="close"
      @add="openAdd"
    />
  </div>
</template>
