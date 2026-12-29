<script setup lang="ts">
import type { Jurisdiction } from '../types/church'
import { websiteUrl } from '../utils/churchPage'

const props = defineProps<{
  isOpen: boolean
}>()

const emit = defineEmits<{
  close: []
  /** A pessoa tem uma lista com várias igrejas */
  many: []
}>()

const UNKNOWN = 'unknown'
const OTHER = 'other'

const { submitChurch } = useSubmissions()
const { fetchJurisdictions } = useJurisdictions()

const emptyForm = () => ({
  jurisdictionId: '',
  customJurisdiction: '',
  name: '',
  address: '',
  schedules: '',
  description: '',
  pastors: '',
  responsibleEmail: '',
  website: '',
  instagram: '',
  youtube: '',
  spotify: ''
})

const form = ref(emptyForm())
const jurisdictions = ref<Jurisdiction[]>([])
const isSubmitting = ref(false)
const isSent = ref(false)
const errorMessage = ref('')
const nameInput = ref<HTMLInputElement | null>(null)

async function loadJurisdictions() {
  if (jurisdictions.value.length) return
  try {
    jurisdictions.value = await fetchJurisdictions()
  } catch (error) {
    // Sem a lista, ainda dá para escolher "Não sei" ou escrever o nome
    console.error('Error loading jurisdictions:', error)
  }
}

function start() {
  form.value = emptyForm()
  isSent.value = false
  errorMessage.value = ''
  nextTick(() => nameInput.value?.focus())
}

watch(() => props.isOpen, (isOpen) => {
  if (!isOpen) return
  loadJurisdictions()
  // Quem fechou sem querer encontra o que já tinha escrito
  if (isSent.value) start()
  else nextTick(() => nameInput.value?.focus())
}, { immediate: true })

function jurisdictionName(): string {
  if (form.value.jurisdictionId === UNKNOWN) return 'Não sei'
  if (form.value.jurisdictionId === OTHER) return form.value.customJurisdiction.trim()
  return jurisdictions.value.find(j => j.id === form.value.jurisdictionId)?.name || ''
}

async function handleSubmit() {
  errorMessage.value = ''
  if (form.value.address.trim().length < 10) {
    errorMessage.value = 'Escreva o endereço completo, com rua, número e cidade.'
    return
  }

  isSubmitting.value = true
  try {
    await submitChurch({
      jurisdiction: jurisdictionName(),
      name: form.value.name,
      address: form.value.address,
      schedules: form.value.schedules,
      description: form.value.description,
      pastors: form.value.pastors,
      responsibleEmail: form.value.responsibleEmail,
      website: websiteUrl(form.value.website),
      instagram: form.value.instagram,
      youtube: form.value.youtube,
      spotify: form.value.spotify
    })
    isSent.value = true
  } catch (error: unknown) {
    console.error('Error submitting church:', error)
    errorMessage.value = 'Não conseguimos enviar agora. O que você escreveu continua aqui: tente de novo em instantes.'
  } finally {
    isSubmitting.value = false
  }
}

const inputClass = 'w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100'
const labelClass = 'block text-sm font-bold text-slate-900 mb-2'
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
          class="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-church-title"
        >
          <header class="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-slate-100">
            <div>
              <h2 id="add-church-title" class="font-serif text-2xl font-bold text-slate-900 leading-tight">
                {{ isSent ? 'Igreja recebida' : 'Cadastrar igreja' }}
              </h2>
              <p v-if="!isSent" class="mt-1 text-sm text-slate-500">
                Tem uma lista?
                <button
                  type="button"
                  class="font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-950"
                  @click="emit('many')"
                >
                  Enviar várias de uma vez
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

          <div v-if="isSent" class="px-5 sm:px-7 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" role="status">
            <p class="text-base text-slate-700 leading-relaxed">
              Obrigado! Vamos conferir os dados, e ela aparece no site depois da revisão.
            </p>
            <div class="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                class="flex-1 min-h-12 px-6 py-3 rounded-xl bg-slate-900 text-white text-base font-bold hover:bg-slate-800 transition-colors"
                @click="emit('close')"
              >
                Fechar
              </button>
              <button
                type="button"
                class="flex-1 min-h-12 px-6 py-3 rounded-xl border border-slate-300 text-slate-800 text-base font-bold hover:border-amber-500 transition-colors"
                @click="start"
              >
                Cadastrar outra
              </button>
            </div>
          </div>

          <form v-else class="flex flex-col min-h-0" @submit.prevent="handleSubmit">
            <div class="px-5 sm:px-7 py-5 overflow-y-auto overscroll-contain space-y-5">
              <div>
                <label for="church-name" :class="labelClass">Nome da igreja</label>
                <input
                  id="church-name"
                  ref="nameInput"
                  v-model="form.name"
                  type="text"
                  required
                  minlength="3"
                  maxlength="200"
                  :class="inputClass"
                  placeholder="Ex: Paróquia da Trindade"
                >
              </div>

              <div>
                <label for="church-address" :class="labelClass">Endereço completo</label>
                <textarea
                  id="church-address"
                  v-model="form.address"
                  required
                  maxlength="500"
                  rows="2"
                  :class="inputClass"
                  placeholder="Rua, número, bairro, cidade e estado"
                />
              </div>

              <div>
                <label for="church-jurisdiction" :class="labelClass">Jurisdição</label>
                <select id="church-jurisdiction" v-model="form.jurisdictionId" required :class="inputClass">
                  <option value="" disabled>Escolha uma</option>
                  <option v-for="j in jurisdictions" :key="j.id" :value="j.id">{{ j.name }} - {{ j.fullName }}</option>
                  <option :value="OTHER">Outra</option>
                  <option :value="UNKNOWN">Não sei</option>
                </select>
                <input
                  v-if="form.jurisdictionId === OTHER"
                  v-model="form.customJurisdiction"
                  type="text"
                  required
                  minlength="2"
                  maxlength="200"
                  class="mt-3"
                  :class="inputClass"
                  aria-label="Nome da jurisdição"
                  placeholder="Nome da jurisdição"
                >
              </div>

              <div>
                <label for="church-schedules" :class="labelClass">
                  Horários dos cultos <span class="font-normal text-slate-500">(se souber)</span>
                </label>
                <textarea
                  id="church-schedules"
                  v-model="form.schedules"
                  maxlength="1000"
                  rows="2"
                  :class="inputClass"
                  placeholder="Ex: domingo às 10h e quarta às 19h30"
                />
              </div>

              <div>
                <label for="church-email" :class="labelClass">E-mail para contato</label>
                <input
                  id="church-email"
                  v-model="form.responsibleEmail"
                  type="email"
                  required
                  maxlength="255"
                  autocomplete="email"
                  :class="inputClass"
                  placeholder="email@exemplo.com"
                >
                <p class="mt-1.5 text-xs text-slate-500">
                  Da igreja ou seu. Só usamos se houver dúvida, e ele não aparece no site.
                </p>
              </div>

              <details class="group border border-slate-200 rounded-xl">
                <summary class="flex items-center justify-between min-h-12 px-4 py-3 text-sm font-bold text-slate-900 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  Mais detalhes (opcional)
                  <svg class="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6" />
                  </svg>
                </summary>
                <div class="px-4 pb-4 space-y-5">
                  <div>
                    <label for="church-pastors" :class="labelClass">Clero</label>
                    <input id="church-pastors" v-model="form.pastors" type="text" maxlength="500" :class="inputClass" placeholder="Ex: Rev. Maria Santos">
                  </div>
                  <div>
                    <label for="church-description" :class="labelClass">Sobre a igreja</label>
                    <textarea id="church-description" v-model="form.description" maxlength="2000" rows="3" :class="inputClass" />
                  </div>
                  <div>
                    <label for="church-website" :class="labelClass">Site</label>
                    <input id="church-website" v-model="form.website" type="text" inputmode="url" autocapitalize="none" :class="inputClass" placeholder="igreja.com.br">
                  </div>
                  <div>
                    <label for="church-instagram" :class="labelClass">Instagram</label>
                    <input id="church-instagram" v-model="form.instagram" type="text" autocapitalize="none" :class="inputClass" placeholder="@igreja">
                  </div>
                  <div>
                    <label for="church-youtube" :class="labelClass">YouTube</label>
                    <input id="church-youtube" v-model="form.youtube" type="text" autocapitalize="none" :class="inputClass" placeholder="youtube.com/@igreja">
                  </div>
                  <div>
                    <label for="church-spotify" :class="labelClass">Spotify</label>
                    <input id="church-spotify" v-model="form.spotify" type="text" autocapitalize="none" :class="inputClass">
                  </div>
                </div>
              </details>

              <p v-if="errorMessage" role="alert" class="px-4 py-3 rounded-xl bg-red-50 text-sm text-red-800">{{ errorMessage }}</p>
            </div>

            <footer class="px-5 sm:px-7 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100">
              <button
                type="submit"
                :disabled="isSubmitting"
                class="w-full min-h-12 px-6 py-3 rounded-xl bg-amber-700 text-white text-base font-bold hover:bg-amber-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
              >
                {{ isSubmitting ? 'Enviando...' : 'Enviar igreja' }}
              </button>
            </footer>
          </form>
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
