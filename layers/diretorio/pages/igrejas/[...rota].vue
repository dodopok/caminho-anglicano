<script setup lang="ts">
import { provideText } from '../../lib/text'
import { pt } from '../../lib/text/pt'

// Só os textos deste idioma vêm com a página.
provideText('pt', pt)

// Uma chave só: a moldura fica parada e o diretório troca o conteúdo.
definePageMeta({ key: 'directory-pt' })
</script>

<template>
  <DirPage lang="pt" />
</template>
