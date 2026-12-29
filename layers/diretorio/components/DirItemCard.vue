<script setup lang="ts">
import { answersOf, cityLabel, organizationName, organizationShort, type Item } from '../lib/directory'
import { normalize } from '../lib/normalize'
import type { Place } from '../lib/search'

/** Cartão de uma igreja ou diocese. É um link de verdade: o clique abre a folha. */
const props = withDefaults(
  defineProps<{ item: Item; distance?: number | null; from?: Place | null; order?: number; days?: number[]; active?: boolean; heading?: 'h2' | 'h3' | 'h4' }>(),
  {
    distance: null,
    from: null,
    order: 0,
    days: () => [],
    heading: 'h3',
  },
)
const { t, lang, directory, itemLink, openItem } = useDirectory()

const organization = computed(() => directory.value.organizations.get(props.item.organization))

/** Bairro ou povoado, quando o endereço traz: "Boa Vista, Recife, PE". */
const place = computed(() => {
  const city = cityLabel(props.item, directory.value, t.church.cityUnknown)
  if (props.item.kind === 'diocese') return props.item.anywhere ? t.diocese.anywhere : city
  const { address, area = address?.match(/ [-–] ([^\d,\-–]{3,28})$/)?.[1]?.trim() } = props.item.church ?? {}
  return area && props.item.city && normalize(area) !== normalize(props.item.city) ? `${area}, ${city}` : city
})

const profile = computed(() => {
  if (props.item.kind !== 'diocese') return []
  const answers = answersOf(props.item, directory.value)
  const ordination = answers.ordination?.value
  const marriage = answers.marriage?.value
  return [
    ordination === 'all' || ordination === 'priests' ? t.filters.womenYes : ordination === 'men' || ordination === 'deacons' ? t.filters.womenNo : '',
    marriage ? `${t.filters.marriage}: ${t.marriage[marriage].toLowerCase()}` : '',
  ].filter(Boolean)
})
</script>

<template>
  <article class="ig" :class="{ on: active }" :style="{ '--k': order }">
    <a class="ab" :href="itemLink(item)" @click="openItem(item, $event)">
      <component :is="heading" class="nm">{{ item.name }}</component>
      <span class="dt">
        <template v-if="distance != null && !item.anywhere"><DirNeedle :from="from" :to="item" :distance="distance" /> · </template>{{ place
        }}<template v-if="item.english"> · {{ t.filters.inEnglish }}</template>
      </span>
      <template v-if="item.kind === 'diocese'">
        <span class="dt">{{ organizationShort(organization, lang) }}</span>
        <span class="tgs"
          ><i v-for="tag in profile" :key="tag">{{ tag }}</i></span
        >
      </template>
      <template v-else>
        <span class="dt">{{ organizationName(organization, lang) }}</span>
        <!-- Onde quase nenhuma igreja tem horário, dizer isso em cada uma só ocupa espaço. -->
        <DirScheduleLine v-if="directory.hasTimes || item.closed || item.services.length" :item="item" :days="days" />
      </template>
    </a>
    <DirHeart :item="item" />
  </article>
</template>
