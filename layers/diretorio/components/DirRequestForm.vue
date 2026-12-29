<script setup lang="ts">
import { requestBody, type RequestKind } from '../lib/report'
import { loadText } from '../lib/text'

/** Pedido de correção ou retirada, de qualquer pessoa. Chega ao painel junto dos avisos de erro. */
const { t, lang } = useDirectory()
const route = useRoute()

const KINDS = Object.keys(t.info.form.kinds) as RequestKind[]
const empty = () => ({ kind: 'fix' as RequestKind, about: '', message: '', source: '', contact: '' })
const draft = ref(empty())
const missing = ref(false)
const status = ref<'idle' | 'sending' | 'failed' | 'done'>('idle')
const field = useTemplateRef<HTMLTextAreaElement>('field')
const heading = useTemplateRef<HTMLElement>('heading')

async function send() {
  if (status.value === 'sending') return
  missing.value = draft.value.message.trim().length < 3
  if (missing.value) return field.value?.focus()
  status.value = 'sending'
  try {
    await $fetch('/api/submissions/report', { method: 'POST', body: requestBody(draft.value, route.path, lang, await loadText('pt')) })
    status.value = 'done'
    draft.value = empty()
    void nextTick(() => heading.value?.focus())
  } catch {
    status.value = 'failed'
  }
}
</script>

<template>
  <div class="infp">
    <template v-if="status === 'done'">
      <h2 ref="heading" tabindex="-1"><DirIcon name="check" />{{ t.info.form.doneTitle }}</h2>
      <p>{{ t.info.form.doneText }}</p>
      <button type="button" class="bt p3" @click="status = 'idle'">{{ t.info.form.another }}</button>
    </template>
    <form v-else novalidate @submit.prevent="send">
      <h2>{{ t.info.form.title }}</h2>
      <div class="cp">
        <span id="request-kind" class="lb">{{ t.info.form.kind }}</span>
        <div class="dds" role="group" aria-labelledby="request-kind">
          <button v-for="kind in KINDS" :key="kind" type="button" class="chip" :aria-pressed="draft.kind === kind" @click="draft.kind = kind">
            {{ t.info.form.kinds[kind] }}
          </button>
        </div>
      </div>
      <div class="cp">
        <label for="request-about"
          >{{ t.info.form.about }} <span>{{ t.report.optional }}</span></label
        >
        <input id="request-about" v-model="draft.about" maxlength="250" :placeholder="t.info.form.aboutPlaceholder" autocomplete="off" />
      </div>
      <div class="cp">
        <label for="request-message">{{ t.info.form.message }}</label>
        <textarea
          id="request-message"
          ref="field"
          v-model="draft.message"
          rows="4"
          maxlength="1200"
          :aria-invalid="missing || undefined"
          :aria-describedby="missing ? 'request-message-error' : undefined"
          @input="missing = false"
        />
        <p v-if="missing" id="request-message-error" class="er">{{ t.info.form.messageMissing }}</p>
      </div>
      <div class="cp">
        <label for="request-source"
          >{{ t.info.form.source }} <span>{{ t.report.optional }}</span></label
        >
        <input id="request-source" v-model="draft.source" maxlength="300" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="https://" />
      </div>
      <div class="cp">
        <label for="request-email"
          >{{ t.info.form.email }} <span>{{ t.report.optional }}</span></label
        >
        <input
          id="request-email"
          v-model="draft.contact"
          type="email"
          inputmode="email"
          autocomplete="email"
          autocapitalize="none"
          maxlength="200"
          aria-describedby="request-email-hint"
        />
        <p id="request-email-hint" class="mut peq">{{ t.info.form.emailHint }}</p>
      </div>
      <p v-if="status === 'failed'" class="er" role="alert">{{ t.report.failed }}</p>
      <button type="submit" class="bt p1" :disabled="status === 'sending'">{{ t.info.form.send }}</button>
    </form>
  </div>
</template>
