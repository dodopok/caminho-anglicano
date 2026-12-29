<script setup lang="ts">
import type { Church } from '../types/church'
import { slugify } from '../utils/slug'
import { REPORT_FIELDS, currentValue, reportField, type ReportChurch, type ReportFieldId } from '../utils/churchReport'

const props = defineProps<{
  isOpen: boolean
  church: ReportChurch | null
  field: ReportFieldId | null
}>()

const emit = defineEmits<{
  close: []
  /** A igreja procurada não está no site: melhor cadastrar */
  add: []
}>()

const { fetchChurches } = useChurches()

const selected = ref<ReportChurch | null>(null)
/** O erro não é de uma igreja (mapa, busca, texto do site) */
const aboutSite = ref(false)
const fieldId = ref<ReportFieldId | null>(null)
const message = ref('')
const contact = ref('')
const trap = ref('')

const isSubmitting = ref(false)
const errorMessage = ref('')
const isSent = ref(false)

const panel = ref<HTMLElement | null>(null)
const messageInput = ref<HTMLTextAreaElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)

const step = computed(() => {
  if (isSent.value) return 'sent'
  return selected.value || aboutSite.value ? 'form' : 'search'
})

const activeField = computed(() => reportField(fieldId.value))
const current = computed(() => selected.value ? currentValue(selected.value, fieldId.value) : '')
/** "Os horários estão errados" já é um aviso útil; nos outros casos é preciso contar o quê. */
const needsMessage = computed(() => aboutSite.value || !fieldId.value || fieldId.value === 'outro')
const canSubmit = computed(() => (needsMessage.value ? message.value.trim().length >= 3 : true) && !isSubmitting.value)

// --- Escolha da igreja --------------------------------------------------------
const search = ref('')
const allChurches = ref<Church[]>([])
const isLoadingChurches = ref(false)
const loadFailed = ref(false)

const matches = computed(() => {
  const words = slugify(search.value).split('-').filter(Boolean)
  if (!words.length) return []
  return allChurches.value
    .filter((church) => {
      const text = slugify(`${church.name} ${church.city} ${church.state} ${church.jurisdiction?.name || ''}`)
      return words.every(word => text.includes(word))
    })
    .slice(0, 8)
})

async function loadChurches() {
  if (allChurches.value.length || isLoadingChurches.value) return
  isLoadingChurches.value = true
  loadFailed.value = false
  try {
    allChurches.value = await fetchChurches()
  } catch {
    loadFailed.value = true
  } finally {
    isLoadingChurches.value = false
  }
}

function chooseChurch(church: ReportChurch) {
  selected.value = church
  aboutSite.value = false
}

function changeChurch() {
  selected.value = null
  aboutSite.value = false
  fieldId.value = null
  startSearch()
}

function startSearch() {
  loadChurches()
  nextTick(() => searchInput.value?.focus())
}

function chooseField(id: ReportFieldId) {
  fieldId.value = id
  nextTick(() => messageInput.value?.focus())
}

// --- Abrir, fechar e enviar ---------------------------------------------------
watch(() => [props.isOpen, props.church, props.field], () => {
  if (!props.isOpen) return
  selected.value = props.church
  fieldId.value = props.field
  aboutSite.value = false
  message.value = ''
  contact.value = ''
  search.value = ''
  errorMessage.value = ''
  isSent.value = false

  if (step.value === 'search') startSearch()
  else nextTick(() => (props.field ? messageInput.value : panel.value)?.focus())
}, { immediate: true })

async function handleSubmit() {
  if (!canSubmit.value) return
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    await $fetch('/api/submissions/report', {
      method: 'POST',
      body: {
        churchId: selected.value?.id ?? null,
        field: aboutSite.value ? null : fieldId.value,
        message: message.value.trim(),
        contact: contact.value.trim(),
        page: window.location.pathname,
        website: trap.value
      }
    })
    isSent.value = true
  } catch (error: unknown) {
    console.error('Error sending report:', error)
    errorMessage.value = 'Não conseguimos enviar agora. Seu texto continua aqui: tente de novo em instantes.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/60 font-sans"
        @click.self="emit('close')"
      >
        <div
          ref="panel"
          class="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          tabindex="-1"
        >
          <header class="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-slate-100">
            <div class="min-w-0">
              <h2 id="report-modal-title" class="font-serif text-2xl font-bold text-slate-900 leading-tight">
                {{ step === 'sent' ? 'Aviso recebido' : 'Avisar um erro' }}
              </h2>
              <p v-if="step === 'form'" class="mt-1 text-sm text-slate-500">
                {{ selected ? `${selected.name}, ${selected.city} - ${selected.state}` : 'Sobre o site em geral' }}
                <button
                  type="button"
                  class="ml-1 font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-950"
                  @click="changeChurch"
                >
                  Trocar
                </button>
              </p>
            </div>
            <button
              type="button"
              class="-mr-2 -mt-1 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Fechar"
              @click="emit('close')"
            >
              <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </header>

          <!-- 1. Qual igreja -->
          <div v-if="step === 'search'" class="px-5 sm:px-7 py-5 overflow-y-auto overscroll-contain">
            <label for="report-search" class="block text-sm font-bold text-slate-900 mb-2">Em qual igreja está o erro?</label>
            <input
              id="report-search"
              ref="searchInput"
              v-model="search"
              type="text"
              autocomplete="off"
              enterkeyhint="search"
              class="w-full px-4 py-3 rounded-xl border border-slate-300 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              placeholder="Nome da igreja ou cidade"
            >

            <p v-if="loadFailed" class="mt-4 text-sm text-slate-600">
              Não conseguimos carregar a lista de igrejas.
              <button type="button" class="font-semibold text-amber-800 underline" @click="loadChurches">Tentar de novo</button>
            </p>
            <p v-else-if="search && isLoadingChurches" class="mt-4 text-sm text-slate-500">Procurando...</p>

            <ul v-if="matches.length" class="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              <li v-for="item in matches" :key="item.id">
                <button
                  type="button"
                  class="w-full text-left px-4 py-3 hover:bg-amber-50 focus:outline-none focus-visible:bg-amber-50 transition-colors"
                  @click="chooseChurch(item)"
                >
                  <span class="block text-sm font-bold text-slate-900">{{ item.name }}</span>
                  <span class="block text-xs text-slate-500">
                    {{ item.city }} - {{ item.state }}<template v-if="item.jurisdiction"> · {{ item.jurisdiction.name }}</template>
                  </span>
                </button>
              </li>
            </ul>

            <div v-else-if="search && allChurches.length" class="mt-4 p-4 rounded-xl bg-slate-50">
              <p class="text-sm text-slate-700">Essa igreja ainda não está no site.</p>
              <button
                type="button"
                class="mt-3 inline-flex items-center min-h-11 px-4 py-2 rounded-xl bg-amber-700 text-white text-sm font-bold hover:bg-amber-800 transition-colors"
                @click="emit('add')"
              >
                Cadastrar igreja
              </button>
            </div>

            <button
              type="button"
              class="mt-5 min-h-11 text-sm font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900"
              @click="aboutSite = true"
            >
              O erro não é em uma igreja
            </button>
          </div>

          <!-- 2. O que está errado -->
          <form v-else-if="step === 'form'" class="flex flex-col min-h-0" @submit.prevent="handleSubmit">
            <div class="px-5 sm:px-7 py-5 overflow-y-auto overscroll-contain space-y-5">
              <fieldset v-if="!aboutSite">
                <legend class="block text-sm font-bold text-slate-900 mb-2">O que está errado?</legend>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="option in REPORT_FIELDS"
                    :key="option.id"
                    type="button"
                    class="min-h-11 px-4 py-2 rounded-full border text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-1"
                    :class="fieldId === option.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-amber-500'"
                    :aria-pressed="fieldId === option.id"
                    @click="chooseField(option.id)"
                  >
                    {{ option.label }}
                  </button>
                </div>
              </fieldset>

              <p v-if="current" class="px-4 py-3 rounded-xl bg-slate-50 text-sm text-slate-600 break-words">
                <span class="block text-xs font-bold text-slate-500 mb-0.5">No site hoje</span>
                {{ current }}
              </p>

              <div v-if="aboutSite || fieldId">
                <label for="report-message" class="block text-sm font-bold text-slate-900 mb-2">
                  {{ activeField?.question || 'O que está errado?' }}
                  <span v-if="!needsMessage" class="font-normal text-slate-500">(se souber)</span>
                </label>
                <textarea
                  id="report-message"
                  ref="messageInput"
                  v-model="message"
                  rows="3"
                  maxlength="2000"
                  class="w-full px-4 py-3 rounded-xl border border-slate-300 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                  :placeholder="activeField?.placeholder || 'Conte com suas palavras'"
                />
              </div>

              <div v-if="aboutSite || fieldId">
                <label for="report-contact" class="block text-sm font-bold text-slate-900 mb-2">
                  E-mail ou WhatsApp <span class="font-normal text-slate-500">(opcional)</span>
                </label>
                <input
                  id="report-contact"
                  v-model="contact"
                  type="text"
                  maxlength="200"
                  autocomplete="email"
                  class="w-full px-4 py-3 rounded-xl border border-slate-300 text-base text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                >
                <p class="mt-1.5 text-xs text-slate-500">Só se precisarmos tirar uma dúvida. Não aparece no site.</p>
              </div>

              <!-- Armadilha para robôs: pessoas não veem nem chegam aqui pelo teclado -->
              <input v-model="trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="hidden">

              <p v-if="errorMessage" role="alert" class="px-4 py-3 rounded-xl bg-red-50 text-sm text-red-800">{{ errorMessage }}</p>
            </div>

            <footer class="px-5 sm:px-7 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100">
              <button
                type="submit"
                :disabled="!canSubmit"
                class="w-full min-h-12 px-6 py-3 rounded-xl bg-amber-700 text-white text-base font-bold hover:bg-amber-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
              >
                {{ isSubmitting ? 'Enviando...' : 'Enviar aviso' }}
              </button>
            </footer>
          </form>

          <!-- 3. Pronto -->
          <div v-else class="px-5 sm:px-7 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" role="status">
            <p class="text-base text-slate-700 leading-relaxed">
              Obrigado por ajudar. Vamos conferir e corrigir no site.
            </p>
            <button
              type="button"
              class="mt-5 w-full min-h-12 px-6 py-3 rounded-xl bg-slate-900 text-white text-base font-bold hover:bg-slate-800 transition-colors"
              @click="emit('close')"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active {
    transition: none;
  }
}
</style>
