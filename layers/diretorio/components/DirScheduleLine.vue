<script setup lang="ts">
import type { Item } from '../lib/directory'
import { capitalize } from '../lib/normalize'
import { byDay, joinTimes } from '../lib/schedule'

/** Horários em uma linha: o primeiro dia inteiro, o segundo abreviado e quantos faltam. */
const props = withDefaults(defineProps<{ item: Item; days?: number[] }>(), { days: () => [] })
const { t } = useDirectory()

const schedule = computed(() => byDay(props.item, props.days))
</script>

<template>
  <span v-if="item.closed" class="ho n">{{ t.church.closed }}</span>
  <span v-else-if="!schedule.length" class="ho n"><DirIcon name="clock" />{{ t.church.noTimes }}</span>
  <span v-else class="ho">
    <DirIcon name="clock" />
    <span>
      <b>{{ capitalize(t.days.long[schedule[0]!.day]!) }} {{ joinTimes(schedule[0]!.times, t) }}</b>
      <template v-if="schedule[1]"> · {{ t.days.short[schedule[1].day] }} {{ joinTimes(schedule[1].times, t) }}</template>
      <template v-if="schedule.length > 2">{{ ` ${t.church.moreDays(schedule.length - 2)}` }}</template>
    </span>
  </span>
</template>
