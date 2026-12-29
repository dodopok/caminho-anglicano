<script setup lang="ts">
import { organizationName } from '../lib/directory'
import { traditionText } from '../lib/report'
import type { Organization } from '../lib/types'

/** Duas ou três jurisdições lado a lado, com as fontes. */
const props = defineProps<{ organizations: Organization[]; title: string }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory } = useDirectory()

const worshipOptions = t.quiz.questions.find((question) => question.id === 'worship')?.options ?? []
const rows = computed(() => {
  const row = (title: string, value: (organization: Organization) => string, sources?: (organization: Organization) => string[] | undefined) => ({
    title,
    cells: props.organizations.map((organization) => ({ slug: organization.slug, value: value(organization), sources: sources?.(organization) })),
  })
  return [
    row(
      t.topics.worship,
      ({ answers }) =>
        answers.worship?.value?.[0].map((value) => worshipOptions.find((option) => option.value === value)?.label).join(', ') || t.ordination.unknown,
    ),
    row(
      t.filters.tradition,
      ({ answers }) => traditionText(answers, t) || t.ordination.unknown,
      ({ answers }) => answers.tradition?.sources,
    ),
    row(
      t.topics.ordination,
      ({ answers }) => t.ordinationSentences[answers.ordination?.value ?? 'unknown'],
      ({ answers }) => answers.ordination?.sources,
    ),
    row(
      t.topics.marriage,
      ({ answers }) => t.marriageSentences[answers.marriage?.value ?? 'unknown'],
      ({ answers }) => answers.marriage?.sources,
    ),
    row(t.topics.family, ({ family }) => (family ? t.families[family] : t.ordination.unknown)),
    row(directory.value.byDiocese ? t.common.diocesesTitle : t.topics.columns[4]!, ({ slug }) => String(directory.value.totals.byOrganization[slug] ?? '–')),
  ]
})
</script>

<template>
  <DirSheetHeader name="compare" @close="emit('close')">
    <template #label>{{ t.organizations.compare }}</template>
    <template #title>{{ title }}</template>
  </DirSheetHeader>
  <div class="fc cmpt" :style="{ '--n': organizations.length }">
    <div class="cab">
      <strong v-for="organization in organizations" :key="organization.slug"
        ><DirOrganizationLogo :organization="organization" />{{ organizationName(organization, lang) }}</strong
      >
    </div>
    <section v-for="row in rows" :key="row.title">
      <h3>{{ row.title }}</h3>
      <div>
        <p v-for="cell in row.cells" :key="cell.slug">{{ cell.value }}<DirSource :sources="cell.sources" /></p>
      </div>
    </section>
    <p class="mut peq">{{ t.organizations.disclaimer }}</p>
  </div>
</template>
