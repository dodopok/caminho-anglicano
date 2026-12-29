<script setup lang="ts">
import { cityLabel, cityName } from '../lib/directory'
import { distanceKm, distanceLabel } from '../lib/geo'
import { animate, enterScreen, isCompact, prefersStill } from '../lib/motion'
import { without } from '../lib/normalize'
import { answerOf, questionsFor, spokesOf } from '../lib/quiz'
import { placeLabel, type Place } from '../lib/search'
import { startCities } from '../lib/suggestions'

/** Quiz em tela cheia: o mostrador gira de assunto em assunto e acende o que foi respondido. */
const { t, lang, directory, cities, loadCities, quiz, usePlace, link, notify, openSheet, load } = useDirectory()
const router = useRouter()

const questions = computed(() => questionsFor(directory.value, t))
const step = computed(() => Math.min(quiz.value.step, questions.value.length - 1))
const question = computed(() => questions.value[step.value]!)
const answer = computed(() => answerOf(quiz.value, question.value.id))
/** Respondida de verdade; "pular" também passa, mas não acende o botão. */
const hasAnswer = computed(() => answer.value != null)
const isLast = computed(() => step.value === questions.value.length - 1)
const spokes = computed(() => spokesOf(directory.value, quiz.value, t, directory.value.country.names[lang], (place) => placeLabel(place, lang)))
/** Onde são sete perguntas, a primeira ponta é o país. */
const spoke = computed(() => step.value + (8 - questions.value.length))

/** No celular o ponteiro fica embaixo: o aro corre ao contrário e o próximo vem da direita. */
const compact = ref(false)
const turn = computed(() => (compact.value ? -1 : 1))
const direction = ref(1)
const heading = useTemplateRef<HTMLElement>('heading')
const dial = useTemplateRef<HTMLElement>('dial')

let timer: ReturnType<typeof setTimeout> | undefined
const later = (delay: number) => {
  clearTimeout(timer)
  timer = setTimeout(() => advance(1), delay)
}
onBeforeUnmount(() => clearTimeout(timer))
const resize = () => (compact.value = isCompact())
onMounted(() => {
  resize()
  addEventListener('resize', resize)
  void loadCities().catch(() => null)
})
onBeforeUnmount(() => removeEventListener('resize', resize))

async function lightUp() {
  await nextTick()
  const point = dial.value?.querySelector<SVGGElement>('.v.agora.on')
  if (!point) return
  point.style.cssText = 'transform-box:fill-box;transform-origin:50% 100%'
  animate(point, [{ transform: 'scale(.15)' }, { transform: 'scale(1)' }], { duration: 520 })
}

function advance(by: 1 | -1) {
  clearTimeout(timer)
  if (by > 0 && isLast.value) {
    quiz.value.done = true
    void nextTick(() => {
      scrollTo({ top: 0 })
      const app = document.getElementById('app')
      if (app) enterScreen(app, true)
    })
    return
  }
  direction.value = by
  let next = step.value + by
  // Respondida no cartão do início: não aparece de novo.
  if (by > 0 && quiz.value.prefilled && questions.value[next]?.id === quiz.value.prefilled && next < questions.value.length - 1) {
    next++
    delete quiz.value.prefilled
  }
  quiz.value.step = next
  void nextTick(() => {
    scrollTo({ top: 0 })
    heading.value?.focus({ preventScroll: true })
  })
}

const selected = (value: string) => (Array.isArray(answer.value) ? answer.value.includes(value) : answer.value === value)
const full = computed(() => {
  const { max, options } = question.value
  return Boolean(max && options && max < options.length && Array.isArray(answer.value) && answer.value.length >= max)
})
function choose(value: string, event: MouseEvent) {
  const { id, max, decisive } = question.value
  if (!max) {
    quiz.value.answers[id] = value
    void lightUp()
    if (!decisive) later(620)
    return
  }
  const current = Array.isArray(answer.value) ? answer.value : []
  if (current.includes(value)) {
    const rest = current.filter((other) => other !== value)
    if (rest.length) quiz.value.answers[id] = rest
    else quiz.value.answers = without(quiz.value.answers, id)
  } else if (current.length >= max) {
    animate(
      event.currentTarget as Element,
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }],
      { duration: 260 },
    )
    notify(t.quiz.swap(max))
  } else {
    quiz.value.answers[id] = [...current, value]
    if (!current.length) void lightUp()
  }
}

/** O peso aparece depois da resposta; se ficar fora da tela, rola até ele. */
const weight = useTemplateRef<HTMLElement>('weight')
watch(hasAnswer, (value) => {
  if (value && question.value.decisive) void nextTick(() => weight.value?.scrollIntoView({ block: 'nearest', behavior: prefersStill() ? 'auto' : 'smooth' }))
})

function next() {
  if (hasAnswer.value) return advance(1)
  const { id } = question.value
  if (id === 'place') quiz.value.place = null
  else quiz.value.answers[id] = null
  quiz.value.decisive[id] = false
  later(260)
}
function leave() {
  if (Object.keys(quiz.value.answers).length || quiz.value.place) notify(t.quiz.kept)
  void router.push(link({ view: 'home' }))
}

/* ---------- lugar ---------- */

const cityText = ref('')
/** O lugar guardado no aparelho só chega depois que a tela abre. */
watch(
  () => quiz.value.place,
  (place) => place && (cityText.value = placeLabel(place, lang)),
  { immediate: true },
)
const found = ref('')
const suggestions = computed(() => startCities({ directory: directory.value, cities: cities.value }))
async function setPlace(place: Place) {
  usePlace(place)
  void lightUp()
  const full = await load().catch(() => null)
  if (full && !full.byDiocese) {
    const nearest = full.items
      .filter((item) => !item.closed && item.city)
      .map((item) => ({ item, distance: distanceKm(item, place) }))
      .sort((a, b) => a.distance - b.distance)[0]
    found.value = place.churches
      ? t.quiz.churchesIn(cityName(place.name, lang, place.region), place.churches)
      : nearest
        ? t.quiz.nearestIn(cityLabel(nearest.item, full, t.church.cityUnknown), distanceLabel(nearest.distance, lang, full.country.miles))
        : ''
  }
  later(found.value ? 1100 : 550)
}
function clearPlace() {
  clearTimeout(timer)
  delete quiz.value.place
  found.value = ''
}
const near = useNearMe((place) => void setPlace(place))

const hint = computed(() => question.value.hint)
const limitHint = computed(() => {
  const { max, options } = question.value
  return max && options && max < options.length ? `${t.quiz.upTo(max)}.` : ''
})
const isDecisive = computed(() => Boolean(quiz.value.decisive[question.value.id]))
</script>

<template>
  <DirQuizResult v-if="quiz.done" />
  <div v-else class="qz">
    <div class="in">
      <div class="qtopo">
        <button id="qv" type="button" :aria-label="t.quiz.back" @click="step ? advance(-1) : leave()"><DirIcon name="back" /></button>
        <p>
          <b>{{ step + 1 }}</b> {{ t.quiz.of }} {{ questions.length }}
        </p>
        <button id="qx" type="button" @click="leave">{{ t.quiz.exit }}</button>
      </div>
      <div class="cab">
        <div ref="dial" class="rosa" :style="{ '--rz': `${-45 * spoke * turn}deg` }"><DirDial :spokes="spokes" :current="spoke" :reverse="compact" /></div>
      </div>
      <div class="pal">
        <div :key="question.id" class="qe" :style="{ '--dx': `${direction * 36}px` }">
          <h1 id="qt" ref="heading" tabindex="-1">{{ question.title }}</h1>
          <p v-if="hint || limitHint">
            {{ hint }} <b v-if="limitHint">{{ limitHint }}</b>
          </p>

          <template v-if="question.id === 'place'">
            <DirCityInput id="qcid" v-model="cityText" :label="question.title" :placeholder="t.quiz.cityPlaceholder" @choose="setPlace" @clear="clearPlace" />
            <button type="button" class="per bt" @click="near.start()"><DirIcon name="target" />{{ t.search.nearMe }}</button>
            <p v-if="found" class="achou" role="status"><DirIcon name="check" />{{ found }}</p>
            <DirNearMe v-else :status="near.status.value" @choose="setPlace" />
            <div class="qcs">
              <template v-if="suggestions.length">
                <p>{{ t.quiz.startCities }}</p>
                <div class="dds">
                  <button v-for="city in suggestions" :key="city.key + city.region" type="button" class="chip" @click="setPlace(city)">
                    {{ cityName(city.name, lang, city.region) }}
                  </button>
                </div>
              </template>
              <button type="button" class="lk" @click="openSheet({ kind: 'countries' })">
                <DirIcon name="world" />{{ directory.country.names[lang] }} · {{ t.country.change }}
              </button>
            </div>
          </template>

          <template v-else>
            <div class="ops" :class="{ cheio: full }" :role="question.max ? 'group' : 'radiogroup'" aria-labelledby="qt">
              <button
                v-for="(option, index) in question.options"
                :key="option.value"
                type="button"
                class="op"
                :class="{ m: question.max }"
                :style="{ '--k': index }"
                :role="question.max ? 'checkbox' : 'radio'"
                :aria-checked="selected(option.value)"
                @click="choose(option.value, $event)"
              >
                <span
                  ><b>{{ option.label }}</b
                  ><small v-if="option.hint">{{ option.hint }}</small></span
                ><i><DirIcon name="check" /></i>
              </button>
            </div>
            <div v-if="question.decisive && hasAnswer" ref="weight" class="peso" role="radiogroup" aria-labelledby="pst">
              <p id="pst">{{ t.quiz.weight }}</p>
              <div class="seg">
                <button type="button" role="radio" :aria-checked="!isDecisive" @click="quiz.decisive[question.id] = false">{{ t.quiz.preference }}</button>
                <button type="button" role="radio" :aria-checked="isDecisive" @click="quiz.decisive[question.id] = true">{{ t.quiz.decisive }}</button>
              </div>
              <p class="psx">{{ isDecisive ? t.quiz.decisiveHint : t.quiz.preferenceHint }}</p>
            </div>
          </template>
          <div class="qb">
            <button id="qc" type="button" class="bt" :class="hasAnswer ? 'p1' : 'cl'" @click="next">
              <template v-if="hasAnswer">{{ isLast ? t.quiz.finish : t.quiz.next }}<DirIcon name="arrow" /></template>
              <template v-else>{{ question.skip }}</template>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
