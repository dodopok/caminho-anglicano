<script setup lang="ts">
import { formOf, type ChurchForm } from '../lib/form'
import { answerText, POSITIONS } from '../lib/labels'
import { answersPatch } from '../lib/profile'
import type { InboxRef, PanelCountry } from '../lib/types'

/** Posições de uma jurisdição ou diocese: valem para todas as igrejas dela que não têm resposta própria. */
const props = withDefaults(defineProps<{ slug: string, country: PanelCountry, inbox?: InboxRef | null, start?: ChurchForm['answers'], source?: string }>(), { inbox: null, start: () => ({}), source: '' })
const emit = defineEmits<{ saved: [], dirty: [dirty: boolean] }>()
const { notify, undo, forgetCountries, ask } = usePanel()
const diocese = computed(() => props.country.dioceses.find((entry) => entry.slug === props.slug))
const organization = computed(() => props.country.organizations.find((entry) => entry.slug === (diocese.value?.organization ?? props.slug)))
const subject = computed(() => diocese.value ?? organization.value)
const from = computed(() => formOf({ answers: subject.value?.answers }).answers)
const answers = ref<ChurchForm['answers']>({ ...from.value, ...props.start })
const source = ref(props.source)
const changes = computed(() => POSITIONS.filter(({ id }) => JSON.stringify(from.value[id]) !== JSON.stringify(answers.value[id])).map(({ id, label }) => ({ key: `answers.${id}`, label, before: answerText(id, from.value[id]), after: answerText(id, answers.value[id]) })))
watch(() => changes.value.length > 0, (dirty) => emit('dirty', dirty), { immediate: true })
watch(from, (value) => (answers.value = { ...value }))
function revert(key: string) {
  const id = key.slice(8) as keyof ChurchForm['answers']
  const { [id]: _, ...others } = answers.value
  answers.value = from.value[id] ? { ...others, [id]: from.value[id] } : others
}
const badSource = computed(() => Boolean(source.value.trim()) && !/^https?:\/\/[^\s.]+\.\S+$/i.test(source.value.trim()))
const saving = ref(false)
async function save() {
  if (saving.value) return
  if (badSource.value) return notify('Use o endereço inteiro da fonte, com https://', { tone: 'bad' })
  if (!await ask({ title: 'Publicar para todas as igrejas dela?', text: `A mudança aparece em ${subject.value?.names.pt} e em todas as igrejas que não têm resposta própria.`, yes: 'Publicar' })) return
  saving.value = true
  try {
    const { event } = await panelApi<{ event: number }>(`profile/${props.slug}`, { method: 'POST', body: { answers: answersPatch(from.value, answers.value, source.value.trim() || undefined), inbox: props.inbox } })
    forgetCountries()
    notify('Posições publicadas. As páginas são renovadas no primeiro acesso após o cache de 24 horas expirar.', { action: { label: 'Desfazer', run: () => void undo(event) } })
    emit('saved')
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <div v-if="subject" class="pn-editor">
    <section v-if="inbox && changes.length" class="pn-card pn-review"><h2>Como fica se você publicar</h2><PnChanges :changes="changes" @revert="revert" /></section>
    <section class="pn-card"><PnPositions v-model="answers" :inherited="diocese ? organization?.answers : undefined" />
      <label class="pn-field"><span>Página onde isto está escrito</span><input v-model="source" inputmode="url" placeholder="https://" autocapitalize="off" :aria-invalid="badSource" /><small class="mut">Uma posição sem fonte aparece no site como leitura nossa.</small></label>
    </section>
    <Transition name="pn-bar"><div v-if="changes.length" class="pn-bar"><div class="pn-bar-in">
      <span class="pn-bar-count"><b :key="changes.length" class="pn-tick">{{ changes.length }}</b>{{ changes.length === 1 ? 'mudança' : 'mudanças' }}</span>
      <button v-if="!inbox" type="button" class="bt p3" @click="answers = { ...from }">Descartar</button>
      <button type="button" class="bt p1" :disabled="saving" @click="save"><span v-if="saving" class="pn-spin" /><PnIcon v-else name="check" />Publicar</button>
    </div></div></Transition>
  </div>
  <PnEmpty v-else title="Não achei esta jurisdição" />
</template>
