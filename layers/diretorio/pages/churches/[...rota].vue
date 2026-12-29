<script setup lang="ts">
import { provideText } from '../../lib/text'
import { en } from '../../lib/text/en'

// Só os textos deste idioma vêm com a página.
provideText('en', en)

// Uma chave só: a moldura fica parada e o diretório troca o conteúdo.
definePageMeta({ key: 'directory-en' })
</script>

<template>
  <DirPage lang="en" />
</template>
