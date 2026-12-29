<script setup lang="ts">
import { churchBody, newDraft, validEmail, withService, type ChurchDraft } from '../lib/add-church'
import { loadText } from '../lib/text'
import { organizationName, sortedOrganizations } from '../lib/directory'
import { animate } from '../lib/motion'
import { commonSundayTimes } from '../lib/search'

/** Cadastro em quatro passos curtos, com a prévia ao lado e o rascunho salvo no aparelho. */
const { t, lang, directory, load, link, openSheet } = useDirectory()
const route = useRoute()

const country = computed(() => directory.value.country)
const draft = ref<ChurchDraft>(newDraft(country.value.code, lang))
const email = ref('')
const step = ref(0)
const errors = ref<{ name?: string; city?: string; email?: string }>({})
const sending = ref(false)
const failed = ref(false)
const form = useTemplateRef<HTMLFormElement>('form')
const heading = useTemplateRef<HTMLElement>('heading')

const TOTAL = 4
const done = computed(() => step.value === TOTAL)

onMounted(() => {
  void load().catch(() => null)
  const kept = deviceStorage.read<ChurchDraft | null>('add', null)
  // Trocou de país no meio: a cidade e a jurisdição de antes não valem mais.
  if (kept)
    draft.value =
      kept.country === country.value.code
        ? { ...draft.value, ...kept }
        : { ...draft.value, ...kept, country: country.value.code, organization: '', otherOrganization: '', city: '' }
  const { city } = route.query
  if (typeof city === 'string' && city) draft.value.city = city.slice(0, 120)
  watch(draft, (value) => !done.value && deviceStorage.write('add', value), { deep: true })
})

const organizations = computed(() => sortedOrganizations(directory.value).filter((organization) => !organization.network))
const organizationLabel = computed(() =>
  draft.value.organization === 'other'
    ? draft.value.otherOrganization.trim() || t.add.other
    : organizationName(directory.value.organizations.get(draft.value.organization), lang),
)

/** Escolheu "Outra": o campo aparece já pronto para escrever. */
const otherOrganization = useTemplateRef<HTMLInputElement>('otherOrganization')
const onOrganization = () => draft.value.organization === 'other' && void nextTick(() => otherOrganization.value?.focus())

/* ---------- horários ---------- */

const USUAL = ['08:00', '09:00', '10:00', '11:00', '18:00', '19:00']
const sundayTimes = computed(() => [...new Set([...commonSundayTimes(directory.value, 6), ...USUAL])].slice(0, 6).sort())
const pickedDays = ref<number[]>([])
const time = ref('10:00')
const has = (day: number, value: string) => draft.value.services.some((service) => service[0] === day && service[1] === value)
const remove = (day: number, value: string) => (draft.value.services = draft.value.services.filter((service) => service[0] !== day || service[1] !== value))
const toggleSunday = (value: string) => (has(0, value) ? remove(0, value) : (draft.value.services = withService(draft.value.services, 0, value)))
const toggleDay = (day: number) =>
  (pickedDays.value = pickedDays.value.includes(day) ? pickedDays.value.filter((other) => other !== day) : [...pickedDays.value, day])
function addTime() {
  if (!time.value) return
  for (const day of pickedDays.value.length ? pickedDays.value : [0]) draft.value.services = withService(draft.value.services, day, time.value)
  pickedDays.value = []
}

/* ---------- passos ---------- */

async function go(next: number) {
  const side = next < step.value ? -24 : 24
  step.value = next
  await nextTick()
  scrollTo({ top: 0 })
  heading.value?.focus({ preventScroll: true })
  // O passo novo entra pelo lado para onde a pessoa está indo.
  animate(
    form.value ?? heading.value?.parentElement,
    [
      { transform: `translateX(${side}px)`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 260 },
  )
}
function check(): boolean {
  const found: typeof errors.value = {}
  if (step.value === 0 && draft.value.name.trim().length < 3) found.name = t.add.missing
  if (step.value === 1 && draft.value.city.trim().length < 2) found.city = t.add.missing
  if (step.value === 3 && !validEmail(email.value)) found.email = email.value.trim() ? t.add.invalidEmail : t.add.missing
  errors.value = found
  const [first] = Object.keys(found)
  if (first) void nextTick(() => form.value?.querySelector<HTMLElement>(`#add-${first}`)?.focus())
  return !first
}
async function submit() {
  if (sending.value || !check()) return
  if (step.value < TOTAL - 1) return go(step.value + 1)
  sending.value = true
  failed.value = false
  try {
    const organization = directory.value.organizations.get(draft.value.organization)?.names.pt
    await $fetch('/api/submissions/church', {
      method: 'POST',
      body: churchBody(draft.value, email.value, { country: country.value.names.pt, organization }, lang, await loadText('pt')),
    })
    deviceStorage.write('add', null)
    go(TOTAL)
  } catch {
    failed.value = true
  } finally {
    sending.value = false
  }
}
function another() {
  draft.value = newDraft(country.value.code, lang)
  email.value = ''
  go(0)
}
</script>

<template>
  <section class="band" :class="{ cadp: !done }">
    <div class="in cad">
      <div v-if="done" class="feito">
        <DirLogo tone="light" />
        <h1 ref="heading" tabindex="-1">{{ t.add.doneTitle }}</h1>
        <p>{{ t.add.doneText }}</p>
        <DirAddPreview :draft="draft" :country="country.names[lang]" :organization="organizationLabel" />
        <div class="ac">
          <button type="button" class="bt p1" @click="another">{{ t.add.another }}</button>
          <NuxtLink class="bt p3" :to="link({ view: 'home' })">{{ t.nav.search }}</NuxtLink>
        </div>
      </div>
      <template v-else>
        <h1>{{ t.add.title }}</h1>
        <p class="mut">{{ t.add.text }}</p>
        <div v-if="!step" class="flt jae">
          <p>{{ t.add.alreadyListed }}</p>
          <DirReportAction class="bt p3">{{ t.report.title }}</DirReportAction>
        </div>
        <div class="prog" role="progressbar" aria-valuemin="1" :aria-valuemax="TOTAL" :aria-valuenow="step + 1" :aria-label="t.add.step(step + 1, TOTAL)">
          <i :style="{ '--p': (step + 1) / TOTAL }" />
        </div>
        <form ref="form" novalidate @submit.prevent="submit">
          <h2 ref="heading" tabindex="-1">{{ t.add.steps[step] }}</h2>

          <template v-if="step === 0">
            <div class="cp">
              <span class="lb">{{ t.add.country }}</span>
              <button type="button" class="selb" @click="openSheet({ kind: 'countries' })">
                <DirIcon name="world" /><span>{{ country.names[lang] }}</span
                ><DirIcon name="down" />
              </button>
            </div>
            <div class="cp">
              <label for="add-name"
                >{{ t.add.name }} <span>{{ t.add.required }}</span></label
              >
              <input
                id="add-name"
                v-model="draft.name"
                maxlength="200"
                :placeholder="t.add.namePlaceholder"
                autocomplete="organization"
                enterkeyhint="next"
                :aria-invalid="Boolean(errors.name) || undefined"
                :aria-describedby="errors.name ? 'add-name-error' : undefined"
                @input="delete errors.name"
              />
              <p v-if="errors.name" id="add-name-error" class="er">{{ errors.name }}</p>
            </div>
            <div class="cp">
              <label for="add-organization"
                >{{ t.add.organization }} <span>{{ t.add.optional }}</span></label
              >
              <select id="add-organization" v-model="draft.organization" @change="onOrganization">
                <option value="">{{ t.common.choose }}</option>
                <option v-for="organization in organizations" :key="organization.slug" :value="organization.slug">
                  {{ organizationName(organization, lang) }}
                </option>
                <option value="other">{{ t.add.other }}</option>
                <option value="unknown">{{ t.add.unknown }}</option>
              </select>
            </div>
            <div v-if="draft.organization === 'other'" class="cp">
              <label for="add-other-organization">{{ t.add.otherName }}</label>
              <input
                id="add-other-organization"
                ref="otherOrganization"
                v-model="draft.otherOrganization"
                maxlength="150"
                :placeholder="t.add.otherPlaceholder"
                autocomplete="off"
                enterkeyhint="next"
              />
            </div>
          </template>

          <template v-else-if="step === 1">
            <div class="cp">
              <label for="add-city"
                >{{ t.add.city }} <span>{{ t.add.required }}</span></label
              >
              <DirCityInput
                id="add-city"
                v-model="draft.city"
                :label="t.add.city"
                :placeholder="country.cities?.[0]"
                :invalid="Boolean(errors.city)"
                :describedby="errors.city ? 'add-city-error' : undefined"
              />
              <p v-if="errors.city" id="add-city-error" class="er">{{ errors.city }}</p>
            </div>
            <div class="cp">
              <label for="add-address"
                >{{ t.add.address }} <span>{{ t.add.optional }}</span></label
              >
              <input id="add-address" v-model="draft.address" maxlength="300" :placeholder="t.add.addressPlaceholder" autocomplete="street-address" />
            </div>
          </template>

          <template v-else-if="step === 2">
            <div class="cp">
              <span id="add-sunday" class="lb">{{ t.add.commonTimes }}</span>
              <div class="dds" role="group" aria-labelledby="add-sunday">
                <button v-for="value in sundayTimes" :key="value" type="button" class="chip" :aria-pressed="has(0, value)" @click="toggleSunday(value)">
                  {{ t.common.clock(value) }}
                </button>
              </div>
            </div>
            <div class="cp">
              <span id="add-days" class="lb">{{ t.add.otherTime }}</span>
              <div class="dds" role="group" aria-labelledby="add-days">
                <button
                  v-for="(label, day) in t.days.short"
                  :key="day"
                  type="button"
                  class="chip"
                  :aria-pressed="pickedDays.includes(day)"
                  :aria-label="t.days.long[day]"
                  @click="toggleDay(day)"
                >
                  {{ label }}
                </button>
              </div>
            </div>
            <div class="cp hor">
              <label for="add-time">{{ t.add.time }}</label>
              <div>
                <input id="add-time" v-model="time" type="time" /><button type="button" class="bt p2" @click="addTime">{{ t.add.addTime }}</button>
              </div>
            </div>
            <ul v-if="draft.services.length" class="hs">
              <li v-for="[day, value] in draft.services" :key="`${day}-${value}`">
                {{ t.days.long[day] }}, {{ t.common.clock(value)
                }}<button type="button" :aria-label="`${t.filters.remove} ${t.days.long[day]} ${t.common.clock(value)}`" @click="remove(day, value)">
                  <DirIcon name="close" />
                </button>
              </li>
            </ul>
            <div class="cp">
              <span id="add-language" class="lb">{{ t.add.language }}</span>
              <div class="dds" role="group" aria-labelledby="add-language">
                <button
                  v-for="(label, index) in t.add.languages"
                  :key="label"
                  type="button"
                  class="chip"
                  :aria-pressed="draft.language === index"
                  @click="draft.language = index"
                >
                  {{ label }}
                </button>
              </div>
            </div>
          </template>

          <template v-else>
            <div class="cp">
              <label for="add-website"
                >{{ t.add.website }} <span>{{ t.add.optional }}</span></label
              >
              <input id="add-website" v-model="draft.website" maxlength="300" :placeholder="t.add.websitePlaceholder" inputmode="url" autocapitalize="none" />
            </div>
            <div class="cp">
              <label for="add-email"
                >{{ t.add.email }} <span>{{ t.add.required }}</span></label
              >
              <input
                id="add-email"
                v-model="email"
                type="email"
                maxlength="255"
                inputmode="email"
                autocomplete="email"
                autocapitalize="none"
                :aria-invalid="Boolean(errors.email) || undefined"
                :aria-describedby="errors.email ? 'add-email-error' : 'add-email-hint'"
                @input="delete errors.email"
              />
              <p v-if="errors.email" id="add-email-error" class="er">{{ errors.email }}</p>
            </div>
            <p id="add-email-hint" class="mut peq">{{ t.add.emailHint }}</p>
            <div class="cp">
              <span id="add-role" class="lb">{{ t.add.role }}</span>
              <div class="dds" role="group" aria-labelledby="add-role">
                <button
                  v-for="(label, index) in t.add.roles"
                  :key="label"
                  type="button"
                  class="chip"
                  :aria-pressed="draft.role === index"
                  @click="draft.role = index"
                >
                  {{ label }}
                </button>
              </div>
            </div>
          </template>

          <p v-if="failed" class="er" role="alert">{{ t.add.failed }}</p>
          <div class="ac pe">
            <button v-if="step" type="button" class="bt p3" @click="go(step - 1)"><DirIcon name="back" />{{ t.add.back }}</button>
            <button type="submit" class="bt p1" :disabled="sending">{{ sending ? t.add.sending : step === TOTAL - 1 ? t.add.send : t.add.next }}</button>
          </div>
        </form>
        <DirAddPreview :draft="draft" :country="country.names[lang]" :organization="organizationLabel" />
        <p class="mut peq">{{ t.add.draft }}</p>
      </template>
    </div>
  </section>
</template>
