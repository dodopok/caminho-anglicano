<script setup lang="ts">
import { organizationName } from '../lib/directory'
import { aboutOrdoUrl, bookChoice, bookName, countryBooks, officeAt, officeUrl, storeUrls, versesOf } from '../lib/ordo'

/** O Ordo na página inicial: a oração desta hora, já aberta no livro que a pessoa escolher. */
const { t, lang, directory, now, mounted } = useDirectory()

const books = computed(() => countryBooks(directory.value))
const chosen = ref(books.value[0]?.code)
const book = computed(() => books.value.find((entry) => entry.code === chosen.value) ?? books.value[0])

// Ofício da manhã como exemplo estável até obter a hora local.
const hour = computed(() => (mounted.value ? new Date(now.value).getHours() : 9))
const office = computed(() => (book.value ? officeAt(hour.value, book.value) : 'morning'))
const today = computed(() =>
  new Intl.DateTimeFormat(t.lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: mounted.value ? undefined : directory.value.country.timezone,
  }).format(new Date(now.value)),
)
const verses = computed(() => book.value && versesOf(book.value, office.value))
const owner = computed(() => {
  const organization = [...directory.value.organizations.values()].find((entry) => entry.books?.includes(book.value?.code ?? ''))
  return [organizationName(organization, lang), t.ordo.languages[book.value?.language ?? '']].filter(Boolean).join(' · ')
})
const url = computed(() => (book.value ? officeUrl(book.value, office.value, lang, 'inicio', directory.value.country.code) : ''))
const stores = computed(() => storeUrls(lang, 'inicio', directory.value.country.code))
</script>

<template>
  <section class="band orb">
    <div class="in">
      <div class="orq">
        <div class="orh">
          <p class="orm">
            <img src="/diretorio/ordo.png" alt="" width="56" height="56" loading="lazy" /><span
              ><b>Ordo</b><small>{{ t.ordo.tagline }}</small></span
            >
          </p>
          <h2>{{ t.ordo.shelfTitle }}</h2>
          <p>{{ t.ordo.shelfText }}</p>
        </div>

        <div v-if="book" class="orf">
          <p class="ora">
            <b>{{ t.ordo.hours[office] }}</b><time v-if="mounted">{{ today }}</time>
          </p>
          <div :key="book.code" class="orv">
            <blockquote v-if="verses" :lang="book.language">
              <p>{{ verses.first }}</p>
              <p v-if="verses.unison">{{ verses.second }}</p>
              <p v-else>
                <b>{{ verses.second }}</b>
              </p>
            </blockquote>
            <p v-else class="orn" :lang="book.language">{{ bookName(book, lang) }}</p>
            <p class="orw">{{ owner }}</p>
          </div>
          <div v-if="books.length > 1" class="orl" role="group" :aria-label="t.ordo.book">
            <button v-for="entry in books" :key="entry.code" type="button" :aria-pressed="entry.code === book.code" @click="chosen = entry.code">
              {{ bookChoice(entry, books, lang, t) }}
            </button>
          </div>
          <a class="bt p1" :href="url" target="_blank" rel="noopener" @click="trackOrdoClick('inicio', 'web')"
            >{{ t.ordo.pray(t.ordo.hours[office]) }}<DirIcon name="arrow"
          /></a>
          <p class="orw">{{ t.ordo.shelfHint }}</p>
        </div>

        <div class="orz">
          <ul>
            <li v-for="reason in t.ordo.reasons" :key="reason"><DirIcon name="check" />{{ reason }}</li>
          </ul>
          <p class="orj">
            <a :href="stores.ios" target="_blank" rel="noopener" @click="trackOrdoClick('inicio', 'ios')">{{ t.ordo.ios }}</a>
            <a :href="stores.android" target="_blank" rel="noopener" @click="trackOrdoClick('inicio', 'android')">{{ t.ordo.android }}</a>
            <a :href="aboutOrdoUrl(lang, 'inicio', directory.country.code)" target="_blank" rel="noopener" @click="trackOrdoClick('inicio', 'site')">{{
              t.ordo.about
            }}</a>
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
