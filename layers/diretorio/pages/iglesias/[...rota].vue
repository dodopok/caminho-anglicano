<script setup lang="ts">
import { provideSpanishNames } from '../../lib/spanish-names'
import { provideText } from '../../lib/text'
import { es } from '../../lib/text/es'

// Só os textos deste idioma vêm com a página.
provideText('es', es)
provideSpanishNames()

// Uma chave só: a moldura fica parada e o diretório troca o conteúdo.
definePageMeta({ key: 'directory-es' })
</script>

<template>
  <DirPage lang="es" />
</template>
