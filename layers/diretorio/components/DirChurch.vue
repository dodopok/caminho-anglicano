<script setup lang="ts">
import { cityLabel, organizationName, type Item } from '../lib/directory'
import { capitalize } from '../lib/normalize'
import type { ReportField, ReportTarget } from '../lib/report'
import { nextService, nowIn, serviceIn, serviceWhen } from '../lib/schedule'
import type { Place } from '../lib/search'
import { languageName } from '../lib/quiz'
import { churchLinks, churchPhones, directionsTo } from '../lib/seo'
import { timezoneOf } from '../lib/timezones'
import { clergyLine, descriptionIn, serviceName, writtenLanguage } from '../lib/translate'

/** Tudo sobre uma igreja: na folha, por cima da busca, ou na página própria. */
const props = defineProps<{
  item: Item
  page?: boolean
  from?: Place | null
  distance?: number | null
  /** Endereço e contatos ainda estão a caminho. */ waiting?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, now, link } = useDirectory()
const { confirmed, confirm } = useChurchConfirmation()
const share = useShare()

const church = computed(() => props.item.church!)
const organization = computed(() => directory.value.organizations.get(props.item.organization))
const diocese = computed(() => directory.value.dioceseItems.find((entry) => entry.slug === church.value.diocese))
const place = computed(() => cityLabel(props.item, directory.value, t.church.cityUnknown))
/** Cidade e CEP, a não ser que o endereço já termine com eles. */
const placeLine = computed(() => {
  const { address = '', postalCode } = church.value
  const said = (text: string | undefined) => !text || address.includes(text)
  return said(props.item.city) && said(postalCode) ? '' : [place.value, postalCode].filter(Boolean).join(' · ')
})
const clock = computed(() => nowIn(timezoneOf(props.item, directory.value.country), new Date(now.value)))
const next = computed(() => nextService(props.item, clock.value))
const links = computed(() => churchLinks(props.item, t.common.website))
const phones = computed(() => churchPhones(props.item))
const notes = computed(() => (church.value.services ?? []).filter((service) => service.kind === 'note').map((service) => serviceName(service.label, lang)))
// o mapa da Igreja Episcopal nem sempre está em dia: em um a cada oito casos ele diz outro horário que o site da igreja
const fromMap = computed(() => /^https:\/\/www\.episcopalassetmap\.org\//.test(church.value.origins?.services ?? ''))
const officeTimes = computed(() => [...new Set(props.item.services.filter((service) => service.kind === 'office').map((service) => service.time))])

/** A semana inteira, com o nome de cada horário; os de dias úteis repetidos vão na nota. */
const week = computed(() =>
  t.days.long
    .map((name, day) => ({ name: capitalize(name), day, services: props.item.services.filter((service) => service.day === day && service.kind !== 'office') }))
    .filter((entry) => entry.services.length),
)
/** "1º, 3º": as semanas do mês; -1 é a última. */
const weekName = (week: number) => (week < 0 ? (lang === 'en' ? 'last' : 'último') : lang === 'en' ? ['1st', '2nd', '3rd', '4th', '5th'][week - 1] : `${week}º`)
const weeksLabel = (weeks: number[] = []) => weeks.map(weekName).join(', ')
/** "em japonês", quando o culto não é no idioma de costume. */
const serviceNotes = ({ weeks, label, language }: { weeks?: number[]; label?: string; language?: string }) =>
  [weeksLabel(weeks), serviceName(label, lang), language && languageName(language, lang)].filter(Boolean).join(' · ')

/** Lugares de culto em português; nos outros, o aviso da primeira visita fala da língua. */
const spoken = computed(() => writtenLanguage(directory.value.country.code))
const description = computed(() => church.value.description && descriptionIn(church.value.description, lang, writtenLanguage(directory.value.country.code)))

const isConfirmed = computed(() => confirmed.value.includes(props.item.key))
const checkedAt = computed(() => {
  if (!church.value.checkedAt) return null
  const date = new Date(`${church.value.checkedAt}T12:00:00Z`)
  return {
    text: date.toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    old: now.value - date.getTime() > 365 * 864e5,
  }
})
const directions = computed(() => directionsTo(props.item, directory.value.country.names[lang]))
const target = (field: ReportField): ReportTarget => ({ field, item: props.item })

function shareChurch() {
  void share(
    props.item.name,
    [
      props.item.name,
      organizationName(organization.value, lang),
      [church.value.address, place.value].filter(Boolean).join(', '),
      next.value ? `${t.church.next}: ${serviceWhen(next.value, t)}` : t.church.noTimes,
    ],
    link({ view: 'church', organization: props.item.organization, slug: props.item.slug }),
  )
}
</script>

<template>
  <DirSheetHeader :page="page" @close="emit('close')">
    <template #label><DirBelongsTo v-if="organization" :organization="organization" :diocese="diocese" /></template>
    <template #actions><DirHeart :item="item" /></template>
    <template #title>{{ item.name }}</template>
    <p>
      {{ place }}<template v-if="distance != null && from"> · <DirNeedle :from="from" :to="item" :distance="distance" /></template>
    </p>
  </DirSheetHeader>

  <div v-if="item.closed" class="pcul nt">
    <span>{{ t.church.closedTitle }}</span>
    <p>{{ t.church.closedText }}</p>
  </div>
  <div v-else class="pcul" :class="{ n: !next }">
    <template v-if="next"
      ><span>{{ t.church.next }}</span
      ><strong>{{ serviceWhen(next, t) }} · {{ serviceIn(next, t) }}</strong></template
    >
    <template v-else>
      <span>{{ t.church.noTimes }}</span>
      <DirReportButton v-if="!item.services.length" :target="target('schedule')" :label="t.report.youKnow" />
    </template>
  </div>

  <div class="fc">
    <section v-if="(week.length || officeTimes.length || notes.length) && !item.closed">
      <DirSectionTitle :target="target('schedule')">{{ t.church.times }}</DirSectionTitle>
      <ul v-if="week.length" class="hd">
        <li v-for="entry in week" :key="entry.day">
          <span
            >{{ entry.name }} <i v-if="entry.day === clock.day">{{ t.common.today }}</i></span
          >
          <b
            ><template v-for="(service, index) in entry.services" :key="index"
              ><br v-if="index" />{{ t.common.clock(service.time) }}<small v-if="serviceNotes(service)">{{ ` ${serviceNotes(service)}` }}</small></template
            ></b
          >
        </li>
      </ul>
      <p v-if="officeTimes.length" class="mut peq">{{ officeTimes.map(t.common.clock).join(', ') }}: {{ t.church.officeHours }}</p>
      <p v-for="note in notes" :key="note" class="mut peq">{{ note }}</p>
      <p v-if="fromMap" class="mut peq">{{ t.church.fromMap }}</p>
      <DirOrigin :url="church.origins?.services" />
    </section>

    <section>
      <DirSectionTitle :target="target('address')">{{ t.church.address }}</DirSectionTitle>
      <p>
        <template v-if="church.address || church.area">{{ church.address || church.area }}<br /></template>{{ placeLine }}
      </p>
      <p v-if="church.unplaced" class="mut peq">{{ church.address ? t.church.notOnMap : t.church.unplaced }}</p>
      <p v-else-if="church.approximate" class="mut peq">{{ t.church.approximate }}</p>
      <DirOrigin :url="church.origins?.place" />
    </section>

    <section>
      <DirSectionTitle :target="target('contact')">{{ t.church.contact }}</DirSectionTitle>
      <ul v-if="links.length || phones.length" class="redes">
        <li v-for="entry in links" :key="entry.url">
          <a :href="entry.url" target="_blank" :rel="church.unchecked ? 'noopener nofollow' : 'noopener'"
            ><DirIcon :name="entry.kind === 'website' ? 'world' : entry.kind" />{{ entry.name }}</a
          >
        </li>
        <li v-for="entry in phones" :key="entry.url">
          <a :href="entry.url" :rel="entry.kind === 'whatsapp' ? 'noopener' : undefined" :target="entry.kind === 'whatsapp' ? '_blank' : undefined"
            ><DirIcon :name="entry.kind" /><span
              >{{ entry.kind === 'whatsapp' ? 'WhatsApp' : t.church.call }}<small>{{ entry.label }}</small></span
            ></a
          >
        </li>
      </ul>
      <DirOrigin v-if="!church.clergy?.length || church.origins?.contact !== church.origins?.clergy" :url="church.origins?.contact" />
      <p v-if="church.clergy?.length" class="mut">{{ t.church.clergy }}: {{ clergyLine(church.clergy, lang) }}</p>
      <DirOrigin v-if="church.clergy?.length" :url="church.origins?.clergy" />
      <p v-if="waiting" class="mut">{{ t.church.waiting }}</p>
      <p v-else-if="!links.length && !phones.length && !church.clergy?.length" class="mut">{{ t.church.nothing }}</p>
    </section>

    <DirChurchProfile v-if="!item.closed" :item="item" />

    <section v-if="description">
      <p>“{{ description.text }}”</p>
      <p v-if="description.translated || description.original" class="mut peq">{{ description.translated ? t.church.translated : t.church.untranslated }}</p>
    </section>

    <section v-if="!item.closed">
      <h3>{{ t.church.firstVisit }}</h3>
      <ol>
        <li v-for="tip in t.church.firstVisitTips(spoken)" :key="tip">{{ tip }}</li>
      </ol>
    </section>

    <DirOrdo v-if="!item.closed" :organization="item.organization" :books="church.books" medium="igreja" :target="target('book')" />

    <section v-if="organization">
      <DirSectionTitle :target="target('organization')">{{ t.church.about }}</DirSectionTitle>
      <DirAbout :organization="organization" :diocese="diocese" />
    </section>

    <DirNearby :item="item" />

    <section class="conf">
      <h3>{{ isConfirmed ? t.church.updated.replace(/ em$/, '') : t.church.confirmTitle }}</h3>
      <p v-if="isConfirmed">{{ t.church.confirmed }}</p>
      <p v-else-if="church.listedIn" class="mut">{{ t.church.listedIn(church.listedIn) }}<DirSource :sources="church.sources" /></p>
      <p v-else-if="church.unchecked" class="mut">{{ t.church.unchecked }}<DirSource :sources="church.sources" /></p>
      <p v-else-if="checkedAt" class="mut">
        {{ t.church.updated }} {{ checkedAt.text }}.<template v-if="checkedAt.old">{{ ` ${t.church.stale}` }}</template
        ><DirSource :sources="church.sources" />
      </p>
      <div class="ac">
        <button v-if="!isConfirmed" type="button" class="bt p3" @click="confirm(item)"><DirIcon name="check" />{{ t.church.confirmYes }}</button>
        <DirReportAction class="bt p3" :target="target('church')">{{ t.church.confirmNo }}</DirReportAction>
      </div>
      <DirDataNotice />
    </section>
  </div>

  <div class="pef tr">
    <button type="button" class="bt p3 so" :aria-label="t.common.share" @click="shareChurch"><DirIcon name="share" /></button>
    <DirReportAction class="bt p3" :target="target('church')">{{ t.report.short }}</DirReportAction>
    <a v-if="!item.anywhere || church.address" class="bt p1" target="_blank" rel="noopener" :href="directions"
      ><DirIcon name="route" />{{ t.church.directions }}</a
    >
  </div>
</template>
