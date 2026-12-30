<script setup lang="ts">
import { animate } from '../../../diretorio/lib/motion'

useHead({ title: 'Entrar' })
const route = useRoute()
const { enter } = usePanelAuth()
const email = ref('')
const password = ref('')
const shown = ref(false)
const sending = ref(false)
const problem = ref(route.query.venceu ? 'Sua entrada venceu. Entre de novo para continuar de onde parou.' : '')
const failed = ref(false)
const capsLock = ref(false)
const card = useTemplateRef<HTMLElement>('card')
const passwordInput = useTemplateRef<HTMLInputElement>('passwordInput')
const opening = ref(false)

/** Só volta para dentro do painel, nunca para um endereço de fora. */
const back = computed(() => {
  const { volta } = route.query
  return typeof volta === 'string' && new RegExp(`^${PANEL_PATH}(/|\\?|$)`).test(volta) && !volta.includes('//') && !volta.includes('\\') ? volta : PANEL_PATH
})
async function submit() {
  if (sending.value) return
  problem.value = !email.value.trim() ? 'Escreva o seu e-mail.' : !password.value ? 'Escreva a sua senha.' : ''
  if (!problem.value) {
    sending.value = true
    problem.value = await enter(email.value, password.value)
    sending.value = false
  }
  failed.value = Boolean(problem.value)
  if (problem.value) {
    animate(card.value, [{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'none' }], { duration: 380 })
    if (email.value.trim()) passwordInput.value?.select()
    return
  }
  // A bússola acha o norte antes de a porta abrir.
  opening.value = true
  await new Promise((done) => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520))
  await navigateTo(back.value)
}
</script>

<template>
  <main class="pn-login" :class="{ 'is-opening': opening, 'is-sending': sending }">
    <div class="pn-login-side" aria-hidden="true"><DirLogo /></div>
    <div class="pn-login-box">
      <form ref="card" novalidate @submit.prevent="submit">
        <DirLogo class="pn-login-logo" />
        <h1>Painel</h1>
        <p class="mut">Entre para cuidar das igrejas do site.</p>
        <label class="pn-field"><span>E-mail</span><input v-model="email" type="email" name="email" autocomplete="username" autocapitalize="off" inputmode="email" autofocus :aria-invalid="failed" /></label>
        <label class="pn-field"><span>Senha</span>
          <span class="pn-password">
            <input ref="passwordInput" v-model="password" :type="shown ? 'text' : 'password'" name="password" autocomplete="current-password" :aria-invalid="failed" @keyup="capsLock = $event.getModifierState?.('CapsLock') ?? false" />
            <button type="button" :aria-label="shown ? 'Esconder a senha' : 'Mostrar a senha'" :aria-pressed="shown" @click="shown = !shown"><PnIcon :name="shown ? 'hidden' : 'eye'" /></button>
          </span>
          <small v-if="capsLock" class="pn-warn">Caps Lock está ligado.</small>
        </label>
        <Transition name="pn-pop"><p v-if="problem" class="pn-alert" role="alert"><PnIcon name="warning" />{{ problem }}</p></Transition>
        <button type="submit" class="bt p1" :disabled="sending || opening"><span v-if="sending" class="pn-spin" />{{ sending ? 'Entrando' : opening ? 'Abrindo o painel' : 'Entrar' }}</button>
      </form>
      <NuxtLink to="/igrejas" class="lk"><PnIcon name="back" />Voltar ao site</NuxtLink>
    </div>
  </main>
</template>
