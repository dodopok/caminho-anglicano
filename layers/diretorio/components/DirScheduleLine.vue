<script setup lang="ts">
import type { Item } from '../lib/directory'
import { capitalize } from '../lib/normalize'
import { byDay, dayTimes } from '../lib/schedule'

/** Horários em uma linha: o primeiro dia inteiro, o segundo abreviado e quantos faltam. */
const props = withDefaults(defineProps<{ item: Item; days?: number[] }>(), { days: () => [] })
const { t } = useDirectory()

const schedule = computed(() => byDay(props.item, props.days))
const more = computed(() => {
  const shown = schedule.value.slice(0, 2).map((entry) => entry.day)
  const days = new Set(schedule.value.map((entry) => entry.day).filter((day) => !shown.includes(day))).size
  return days ? t.church.moreDays(days) : schedule.value.length > 2 ? t.church.moreTimes : ''
})
</script>

<template>
  <span v-if="item.closed" class="ho n">{{ t.church.closed }}</span>
  <span v-else-if="!schedule.length" class="ho n"><DirIcon name="clock" />{{ t.church.noTimes }}</span>
  <span v-else class="ho">
    <DirIcon name="clock" />
    <span>
      <b>{{ capitalize(dayTimes(schedule[0]!, t)) }}</b>
      <template v-if="schedule[1]"> · {{ dayTimes(schedule[1], t, 'short') }}</template>
      <template v-if="more">{{ ` ${more}` }}</template>
    </span>
  </span>
</template>
