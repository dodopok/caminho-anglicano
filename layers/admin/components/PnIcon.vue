<script setup lang="ts">
import { icons as site } from '../../diretorio/lib/icons'

/** Os ícones do site, mais os que só o painel usa, na mesma grade e no mesmo traço. */
const own = {
  home: '<path d="M4 11.5 12 5l8 6.5M6.5 10v9.5h11V10M10 19.500v-5h4v5"/>',
  inbox: '<path d="M4 13.5 6.500 5h11L20 13.500V19H4zM4 13.500h4.500l1.500 2.500h4l1.500-2.500H20"/>',
  balance: '<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.500 6.500a3 3 0 0 0 5 0zM19 7l-2.500 6.500a3 3 0 0 0 5 0z"/>',
  leave: '<path d="M14 4.500H5.500v15H14M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500"/>',
  mail: '<rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  external: '<path d="M13.500 4.500h6v6M19 5l-8.500 8.500M10 6H5v13h13v-5"/>',
  undo: '<path d="M4 8.500h10a5 5 0 0 1 0 10H8M7.500 5 4 8.500 7.500 12"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  hidden: '<path d="M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.700 3.400M6 7.700A17 17 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-.900M10 10.200a2.800 2.800 0 0 0 3.900 3.900"/>',
  trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.800 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>',
  warning: '<path d="M12 4.500 2.800 19.500h18.400zM12 10v4.500M12 17v.100"/>',
  download: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 19.500h14"/>',
  merge: '<path d="M6 4v3.500c0 4 6 3.500 6 8V20M18 4v3.500c0 4-6 3.500-6 8M9 17l3 3 3-3"/>',
  sparkle: '<path d="M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600L4.500 11l5.600-1.900z"/>',
} as const
const all: Record<string, string> = { ...site, ...own }
defineProps<{ name: keyof typeof site | keyof typeof own }>()
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- desenhos fixos -->
  <svg class="i" viewBox="0 0 24 24" aria-hidden="true" v-html="all[name]" />
</template>
