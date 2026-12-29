<script setup lang="ts">
import { answersOf, underReview, type Item } from '../lib/directory'
import type { ReportField, ReportTarget } from '../lib/report'
import type { Organization, Topic, Tradition } from '../lib/types'

/** O que uma jurisdição ou diocese afirma: domingo, ênfase, ordenação e casamento. */
const props = defineProps<{ organization?: Organization; item?: Item }>()
const { t, directory } = useDirectory()

const answers = computed(() => (props.item ? answersOf(props.item, directory.value) : (props.organization?.answers ?? {})))
const options = (id: string) => t.quiz.questions.find((question) => question.id === id)?.options ?? []
const optionLabel = (id: string, value: string) => options(id).find((option) => option.value === value)?.label ?? value

const worship = computed(() => answers.value.worship?.value)
const emphasis = computed(() => answers.value.emphasis?.value)
const tradition = computed<[Tradition[], Tradition[]] | undefined>(() => answers.value.tradition?.value)
/** Sem página pública que sustente a resposta, dizemos que a leitura é nossa. */
const ownReading = (topic: Topic) => Boolean(answers.value[topic]?.value && !answers.value[topic]?.sources?.length)
const target = (field: ReportField): ReportTarget => ({ field, item: props.item, organization: props.organization })
</script>

<template>
  <p v-if="underReview(answers)" class="nota">{{ t.topics.underReview }}</p>
  <section class="bl">
    <DirSectionTitle :target="target('worship')">{{ t.topics.worship }}</DirSectionTitle>
    <template v-if="worship">
      <p>{{ worship[0].map((value) => t.worshipSentences[value]).join(' ') }}</p>
      <p v-if="worship[1].length" class="mut">{{ t.topics.also }} {{ worship[1].map((value) => optionLabel('worship', value).toLowerCase()).join(', ') }}.</p>
      <span class="nos">{{ t.common.ourReading }}</span>
    </template>
    <p v-else>{{ t.ordinationSentences.unknown }}</p>
  </section>

  <section class="bl">
    <DirSectionTitle :target="target('emphasis')">{{ t.topics.emphasis }}</DirSectionTitle>
    <p v-if="tradition" class="tgs g">
      <i v-for="value in tradition[0]" :key="value" class="k">{{ t.traditions[value] }}</i>
      <i v-for="value in tradition[1]" :key="value">{{ t.traditions[value] }}</i>
    </p>
    <p v-if="emphasis">{{ emphasis[0].map((value) => optionLabel('emphasis', value)).join('. ') }}.</p>
    <p v-else-if="!tradition">{{ t.ordinationSentences.unknown }}</p>
    <span v-if="ownReading('tradition')" class="nos">{{ t.common.ourReading }}</span>
    <DirSource :sources="answers.tradition?.sources" />
  </section>

  <section class="bl">
    <DirSectionTitle :target="target('ordination')">{{ t.topics.ordination }}</DirSectionTitle>
    <p>{{ t.ordinationSentences[answers.ordination?.value ?? 'unknown'] }}</p>
    <span v-if="ownReading('ordination')" class="nos">{{ t.common.ourReading }}</span>
    <DirSource :sources="answers.ordination?.sources" />
  </section>

  <section class="bl">
    <DirSectionTitle :target="target('marriage')">{{ t.topics.marriage }}</DirSectionTitle>
    <p>{{ t.marriageSentences[answers.marriage?.value ?? 'unknown'] }}</p>
    <span v-if="ownReading('marriage')" class="nos">{{ t.common.ourReading }}</span>
    <DirSource :sources="answers.marriage?.sources" />
  </section>
</template>
