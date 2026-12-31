<script setup lang="ts">
/** As correções já respondidas que ainda vão ser enviadas. */
defineProps<{ labels: string[] }>()
defineEmits<{ drop: [index: number] }>()
const { t } = useDirectory()
</script>

<template>
  <section class="kpt">
    <h3 id="report-kept">{{ t.report.kept(labels.length) }}</h3>
    <ul aria-labelledby="report-kept">
      <li v-for="(label, index) in labels" :key="`${index}-${label}`">
        <DirIcon name="check" /><span>{{ label }}</span>
        <button type="button" class="lk" :aria-label="`${t.report.drop} ${label}`" @click="$emit('drop', index)">{{ t.report.drop }}</button>
      </li>
    </ul>
  </section>
</template>
