<script setup lang="ts">
import type { ReportQuestion } from '../lib/report'

/** Uma pergunta do aviso de erro: para tocar quando há opções, para escrever quando não há. */
const props = defineProps<{ question: ReportQuestion; missing?: boolean }>()
const value = defineModel<string[]>({ required: true })
const { t } = useDirectory()

const id = computed(() => `report-${props.question.id}`)
const describedBy = computed(() => [props.question.hint && `${id.value}-hint`, props.missing && `${id.value}-error`].filter(Boolean).join(' ') || undefined)
const text = computed({ get: () => value.value[0] ?? '', set: (next: string) => (value.value = [next]) })
/** "Nada disso" e "Nenhuma dessas" não combinam com as outras. */
const ALONE = ['none', 'other']

function toggle(option: string) {
  const { max } = props.question
  if (!max) return (value.value = [option])
  if (value.value.includes(option)) return (value.value = value.value.filter((entry) => entry !== option))
  const kept = ALONE.includes(option) ? [] : value.value.filter((entry) => !ALONE.includes(entry))
  // Passou do limite: a mais antiga dá lugar à nova.
  value.value = [...kept, option].slice(-max)
}

/* ---------- onde a pessoa está ---------- */

const locating = ref(false)
const noLocation = ref(false)
function useLocation() {
  locating.value = true
  noLocation.value = false
  const done = (found?: GeolocationPosition) => {
    locating.value = false
    if (found) text.value = `https://www.google.com/maps?q=${found.coords.latitude.toFixed(6)},${found.coords.longitude.toFixed(6)}`
    else noLocation.value = true
  }
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(done, () => done(), { enableHighAccuracy: true, timeout: 12000 })
  else done()
}
</script>

<template>
  <div class="cp" :data-question="question.id">
    <component :is="question.options ? 'span' : 'label'" :id="`${id}-label`" :for="question.options ? undefined : id" class="lb"
      >{{ question.label }} <span v-if="question.optional">{{ t.report.optional }}</span></component
    >
    <p v-if="question.hint" :id="`${id}-hint`" class="mut peq">{{ question.hint }}</p>

    <select
      v-if="question.kind === 'select'"
      :id="id"
      :value="text"
      :aria-labelledby="`${id}-label`"
      :aria-invalid="missing || undefined"
      :aria-describedby="describedBy"
      @change="text = ($event.target as HTMLSelectElement).value"
    >
      <option value="" disabled>{{ t.common.choose }}</option>
      <option v-for="option in question.options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <div
      v-else-if="question.options"
      :class="question.kind === 'rows' ? 'ops' : 'dds'"
      :role="question.max ? 'group' : 'radiogroup'"
      :aria-labelledby="`${id}-label`"
      :aria-describedby="describedBy"
    >
      <button
        v-for="(option, index) in question.options"
        :key="option.value"
        type="button"
        :class="question.kind === 'rows' ? ['op', { m: question.max }] : 'chip'"
        :style="{ '--k': index }"
        :role="question.max ? 'checkbox' : 'radio'"
        :aria-checked="value.includes(option.value)"
        @click="toggle(option.value)"
      >
        <template v-if="question.kind === 'rows'">
          <span
            ><b>{{ option.label }}</b
            ><small v-if="option.hint">{{ option.hint }}</small></span
          ><i><DirIcon name="check" /></i>
        </template>
        <template v-else>{{ option.label }}</template>
      </button>
    </div>
    <textarea
      v-else-if="question.kind === 'long'"
      :id="id"
      v-model="text"
      rows="3"
      maxlength="1000"
      :placeholder="question.placeholder"
      :aria-invalid="missing || undefined"
      :aria-describedby="describedBy"
    />
    <input
      v-else
      :id="id"
      v-model="text"
      :type="question.kind === 'time' ? 'time' : 'text'"
      maxlength="400"
      :inputmode="question.kind === 'link' ? 'url' : undefined"
      :autocapitalize="question.kind === 'link' ? 'none' : undefined"
      autocomplete="off"
      :placeholder="question.placeholder"
      :aria-invalid="missing || undefined"
      :aria-describedby="describedBy"
    />

    <template v-if="question.kind === 'place'">
      <button type="button" class="lk aqui" :disabled="locating" @click="useLocation">
        <DirSearching v-if="locating" /><DirIcon v-else name="target" />{{ t.report.ask.here }}
      </button>
      <p v-if="noLocation" class="mut peq" role="status">{{ t.report.ask.hereFailed }}</p>
    </template>
    <p v-if="missing" :id="`${id}-error`" class="er">{{ t.report.ask.missing }}</p>
  </div>
</template>
