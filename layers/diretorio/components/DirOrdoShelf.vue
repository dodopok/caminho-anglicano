<script setup lang="ts">
import { organizationName } from '../lib/directory'
import { aboutOrdoUrl, bookName, countryBooks, officeAt, officeUrl } from '../lib/ordo'
import { nowIn } from '../lib/schedule'

/** Os livros de oração do país, para orar todos os dias no Ordo. */
const { t, lang, directory, now, mounted } = useDirectory()

const hour = computed(() => (mounted.value ? new Date(now.value).getHours() : nowIn(directory.value.country.timezone, new Date(now.value)).hour))
const books = computed(() =>
  countryBooks(directory.value).map((book) => {
    const owner = [...directory.value.organizations.values()].find((organization) => organization.books?.includes(book.code))
    const office = officeAt(hour.value, book)
    return {
      code: book.code,
      name: bookName(book, lang),
      language: book.language,
      url: officeUrl(book, office, lang, 'inicio', directory.value.country.code),
      detail: [organizationName(owner, lang), t.ordo.languages[book.language]].filter(Boolean).join(' · ') || t.ordo.hours[office],
    }
  }),
)
</script>

<template>
  <section class="band soft orb">
    <div class="in">
      <div class="orh">
        <h2>{{ t.ordo.shelfTitle }}</h2>
        <p>{{ t.ordo.shelfText }}</p>
        <a class="lk" :href="aboutOrdoUrl(lang, 'inicio', directory.country.code)" target="_blank" rel="noopener">{{ t.ordo.about }}</a>
      </div>
      <ul class="lvs">
        <li v-for="book in books" :key="book.code">
          <a :href="book.url" target="_blank" rel="noopener">
            <b :lang="book.language">{{ book.name }}</b><span>{{ book.detail }}</span
            ><DirIcon name="arrow" />
          </a>
        </li>
      </ul>
    </div>
  </section>
</template>
