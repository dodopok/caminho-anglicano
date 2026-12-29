<script setup lang="ts">
import { organizationShort, type Item } from '../lib/directory'

/** Dioceses que se distinguem das outras, com o motivo. */
defineProps<{ items: Item[] }>()
const { lang, directory, itemLink, openItem } = useDirectory()
</script>

<template>
  <ul class="dnt">
    <li v-for="item in items" :key="item.key">
      <a :href="itemLink(item)" @click="openItem(item, $event)">
        <strong>{{ item.name }}</strong>
        <span class="mut">{{ organizationShort(directory.organizations.get(item.organization), lang) }}</span>
        <span>{{ item.diocese?.profile?.[lang] }}</span>
      </a>
    </li>
  </ul>
</template>
