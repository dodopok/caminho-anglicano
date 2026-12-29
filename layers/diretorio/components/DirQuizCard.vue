<script setup lang="ts">
import { questionsFor, spokesOf, started } from '../lib/quiz'
import { placeLabel } from '../lib/search'
import { prefersStill } from '../lib/motion'

/** Convite ao quiz com a primeira pergunta já na tela. */
const { t, lang, directory, quiz, mounted, link } = useDirectory()
const router = useRouter()
const { morph } = useDirectoryFrame()

const question = t.quiz.questions.find((entry) => entry.id === 'worship')!
const total = computed(() => questionsFor(directory.value, t).length)
const spokes = computed(() => spokesOf(directory.value, quiz.value, t, directory.value.country.names[lang], (place) => placeLabel(place, lang)))
const chosen = ref('')
/** O brilho que chama para o quiz: algumas vezes, devagar, e para no primeiro toque. */
const calm = ref(false)
/** A escolha feita aqui preenche o botão antes de o quiz abrir; o convite só muda na próxima visita. */
const begun = computed(() => mounted.value && !chosen.value && started(quiz.value))

function choose(value: string) {
  chosen.value = value
  Object.assign(quiz.value, { step: 0, done: false, prefilled: 'worship' })
  quiz.value.answers.worship = value
  setTimeout(
    () => {
      morph.value = true
      void router.push(link({ view: 'quiz' }))
    },
    prefersStill() ? 0 : 180,
  )
}
</script>

<template>
  <section class="qzc" :class="{ calma: calm || begun }" aria-labelledby="dir-quiz" @pointerdown="calm = true" @focusin="calm = true">
    <div class="qzh">
      <h2 id="dir-quiz">{{ t.home.quizTitle }}</h2>
      <p>{{ t.home.quizText.replace('8', String(total)) }}</p>
      <span class="qzr"><DirRose :spokes="spokes" :current="begun ? -1 : 0" /></span>
    </div>
    <NuxtLink v-if="begun" class="bt p1" :to="link({ view: 'quiz' })" @click="morph = true">{{ quiz.done ? t.home.quizResult : t.home.quizResume }}</NuxtLink>
    <template v-else>
      <p id="dir-quiz-question" class="qzq">{{ question.title }}</p>
      <div class="qzo" role="group" aria-labelledby="dir-quiz-question">
        <button v-for="option in question.options" :key="option.value" type="button" :class="{ ok: chosen === option.value }" @click="choose(option.value)">
          <span
            ><b>{{ option.label }}</b
            ><small>{{ option.hint }}</small></span
          ><DirIcon name="arrow" />
        </button>
      </div>
    </template>
  </section>
</template>
