<script setup lang="ts">
import type { Crumb } from '../lib/seo'

defineProps<{ crumbs: Crumb[] }>()
</script>

<template>
  <nav class="dir-crumbs" aria-label="Breadcrumb">
    <ol>
      <li v-for="(crumb, index) in crumbs" :key="crumb.path">
        <NuxtLink v-if="index < crumbs.length - 1" :to="crumb.path">{{ crumb.name }}</NuxtLink>
        <span v-else aria-current="page">{{ crumb.name }}</span>
      </li>
    </ol>
  </nav>
</template>
