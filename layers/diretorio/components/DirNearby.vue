<script setup lang="ts">
import { organizationShort, type Item } from '../lib/directory'
import { distanceKm, distanceLabel } from '../lib/geo'

/** As mais próximas de uma igreja ou diocese. */
const props = defineProps<{ item: Item }>()
const { t, lang, directory, itemLink, openItem } = useDirectory()

const nearby = computed(() =>
  directory.value.items
    .filter((other) => other.key !== props.item.key && other.kind === props.item.kind && !other.anywhere && !other.closed)
    .map((other) => ({ other, distance: distanceKm(props.item, other) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 4),
)
</script>

<template>
  <section v-if="nearby.length && !item.anywhere" class="vz">
    <h3>{{ item.kind === 'diocese' ? t.diocese.nearby : t.church.nearby }}</h3>
    <a v-for="{ other, distance } in nearby" :key="other.key" :href="itemLink(other)" @click="openItem(other, $event)">
      <span
        >{{ other.name
        }}<span v-if="other.kind === 'diocese'" class="mut">{{ ` ${organizationShort(directory.organizations.get(other.organization), lang)}` }}</span></span
      >
      <span class="mut">{{ distanceLabel(distance, lang, directory.country.miles) }}</span>
    </a>
  </section>
</template>
