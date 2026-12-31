<script setup lang="ts">
import type { Lang } from '../../diretorio/lib/types'

/** Falar com quem escreveu: e-mail abre pronto para responder, telefone abre no WhatsApp. */
const props = defineProps<{ contact: string, subject: string, lang?: Lang }>()
const { notify } = usePanel()
const email = computed(() => props.contact.match(/[^\s<>,;]+@[^\s<>,;]+\.[^\s<>,;]+/)?.[0])
const phone = computed(() => {
  const digits = props.contact.replace(/\D/g, '')
  return !email.value && digits.length >= 10 && digits.length <= 15 ? (digits.length <= 11 && !props.contact.trim().startsWith('+') ? `55${digits}` : digits) : ''
})
const href = computed(() => {
  const text = {
    pt: `Olá! Obrigado por escrever ao Caminho Anglicano sobre ${props.subject}.\n\n`,
    en: `Hello! Thank you for writing to Find Anglican about ${props.subject}.\n\n`,
    es: `¡Hola! Gracias por escribir a Find Anglican sobre ${props.subject}.\n\n`,
  }[props.lang ?? 'pt']
  if (email.value) return `mailto:${encodeURIComponent(email.value).replace('%40', '@')}?subject=${encodeURIComponent(props.subject)}&body=${encodeURIComponent(text)}`
  return phone.value ? `https://wa.me/${phone.value}?text=${encodeURIComponent(text)}` : ''
})
async function copy() {
  await navigator.clipboard.writeText(props.contact).then(() => notify('Contato copiado.'), () => notify('Não consegui copiar.', { tone: 'bad' }))
}
</script>

<template>
  <p class="pn-contact">
    <PnIcon :name="email ? 'mail' : 'phone'" /><span>{{ contact }}</span>
    <button type="button" class="pn-round" aria-label="Copiar o contato" @click="copy"><PnIcon name="copy" /></button>
    <a v-if="href" :href="href" target="_blank" rel="noopener" class="lk">Responder</a>
  </p>
</template>
