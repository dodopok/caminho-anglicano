<script setup lang="ts">
import { emptyFilters, findCity, placeLabel, type Place } from '../lib/search'
import { normalize } from '../lib/normalize'

/** O que aparece enquanto o aparelho procura a localização, ou quando ele não deixa. */
defineProps<{ status: 'idle' | 'locating' | 'failed' }>()
const emit = defineEmits<{ choose: [place: Place] }>()
const { t, directory, cities, loadCities, goSearch, lang } = useDirectory()

const names = computed(() => directory.value.country.cities ?? directory.value.totals.cities.slice(0, 5).map(([city]) => city))

async function choose(name: string) {
  await loadCities()
  const key = normalize(name)
  const city = findCity(cities.value, key) ?? cities.value.find((entry) => entry.key.startsWith(key))
  if (city) emit('choose', city)
  else goSearch(emptyFilters({ text: name }), placeLabel({ name, region: '' }, lang))
}
</script>

<template>
  <div class="lc" aria-live="polite">
    <p v-if="status === 'locating'" class="esp1"><DirSearching />{{ t.search.locating }}</p>
    <div v-else-if="status === 'failed'" class="loc">
      <p>{{ t.search.noLocation }}</p>
      <div class="ex">
        <button v-for="name in names" :key="name" type="button" @click="choose(name)">{{ name }}</button>
      </div>
    </div>
  </div>
</template>
