<script setup lang="ts">
import type { Item } from '../lib/directory'

/** A linha da diocese, dentro de "Sobre a jurisdição". */
defineProps<{ diocese: Item }>()
const { t, link, openItem } = useDirectory()
</script>

<template>
  <div>
    <dt>{{ t.diocese.label }}</dt>
    <dd>
      <a :href="link({ view: 'diocese', slug: diocese.slug })" @click="openItem(diocese, $event)">{{ diocese.name }}</a>
    </dd>
  </div>
</template>
