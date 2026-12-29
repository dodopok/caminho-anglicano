<script setup lang="ts">
import { SITE_NAMES } from '../lib/seo'
import type { Evaluation, Spoke } from '../lib/quiz'

/** As regras da marca, aplicadas com as próprias peças do site. */
const { t, lang } = useDirectory()

const name = SITE_NAMES[lang].split(' ')
const HEXES = ['#2f1d13', '#432817', '#935218', '#e8b27a', '#f5ebdf', '#fffcf7']
const spokes = t.quiz.questions.map((question, index): Spoke => ({
  id: question.id,
  label: question.label,
  answer: '',
  state: index < 5 ? 'answered' : 'open',
}))
const fit: Evaluation['marks'] = { worship: 2, emphasis: 1, tradition: 2, ordination: 2, marriage: 1 }
</script>

<template>
  <section class="mk1">
    <div class="in">
      <div class="mkl"><DirLogo /></div>
      <div>
        <h1>{{ t.brand.title }}</h1>
        <p>{{ t.brand.text }}</p>
      </div>
    </div>
  </section>
  <section class="band">
    <div class="in">
      <h2>{{ t.brand.symbol }}</h2>
      <p class="mkp">{{ t.brand.symbolText }}</p>
      <div class="mks">
        <figure class="ass">
          <span class="marca"
            ><DirLogo tone="light" /><span>{{ name[0] }}<br />{{ name[1] }}</span></span
          >
          <figcaption>{{ t.brand.signature }}</figcaption>
        </figure>
        <figure class="apx">
          <span><DirLogo /></span>
          <figcaption>{{ t.brand.appIcon }}</figcaption>
        </figure>
        <figure>
          <span style="background: #fffcf7; color: #2f1d13; --fundo: #fffcf7"><DirLogo tone="mono" /></span>
          <figcaption>{{ t.brand.oneColour }}</figcaption>
        </figure>
        <figure>
          <span style="background: #935218; color: #fff; --fundo: #935218"><DirLogo tone="mono" /></span>
          <figcaption>{{ t.brand.onCaramel }}</figcaption>
        </figure>
      </div>
    </div>
  </section>
  <section class="band soft">
    <div class="in">
      <h2>{{ t.brand.compass }}</h2>
      <p class="mkp">{{ t.brand.compassText }}</p>
      <ul class="mkb">
        <li v-for="([title, text], index) in t.brand.compassUses" :key="title">
          <div>
            <span v-if="index === 0" class="rumo gr">
              <svg viewBox="-12 -12 24 24" aria-hidden="true">
                <circle r="11" />
                <g style="--a: 45deg">
                  <path d="M0 7L-5 5 0-8Z" />
                  <path class="b" d="M0 7L5 5 0-8Z" />
                </g></svg
              >{{ t.brand.example }}
            </span>
            <span v-else-if="index === 1" class="mkd"><DirDial :spokes="spokes" :current="5" /></span>
            <DirMatch v-else-if="index === 2" :marks="fit" />
            <svg v-else class="mkpin" viewBox="-14 -32 28 36" aria-hidden="true">
              <path class="pa" d="M0 0L-9-18 0-29Z" />
              <path class="pb" d="M0 0L9-18 0-29Z" />
            </svg>
          </div>
          <h3>{{ title }}</h3>
          <p>{{ text }}</p>
        </li>
      </ul>
    </div>
  </section>
  <section class="band">
    <div class="in mk2">
      <div>
        <h2>{{ t.brand.colours }}</h2>
        <ul class="mkc">
          <li v-for="([title, text], index) in t.brand.colourNames" :key="title" :style="{ background: HEXES[index], color: index < 3 ? '#fff' : '#2f1d13' }">
            <strong>{{ title }}</strong
            ><code>{{ HEXES[index] }}</code
            ><span>{{ text }}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2>{{ t.brand.type }}</h2>
        <div class="mkf">
          <strong>{{ t.brand.headingSample }}</strong>
          <p>{{ t.brand.headingText }}</p>
          <b>{{ t.brand.bodySample }}</b>
          <p>{{ t.brand.bodyText }}</p>
        </div>
        <h2>{{ t.brand.ring }}</h2>
        <p class="mkp">{{ t.brand.ringText }}</p>
        <div class="mka aro" />
      </div>
    </div>
  </section>
  <section class="band soft">
    <div class="in">
      <h2>{{ t.brand.voice }}</h2>
      <p class="mkp">{{ t.brand.voiceText }}</p>
      <div class="mkv">
        <b>{{ t.brand.yes }}</b><b>{{ t.brand.no }}</b>
        <template v-for="[good, bad] in t.brand.voiceExamples" :key="good"
          ><p>{{ good }}</p>
          <p class="mut">
            <s>{{ bad }}</s>
          </p></template
        >
      </div>
    </div>
  </section>
</template>
