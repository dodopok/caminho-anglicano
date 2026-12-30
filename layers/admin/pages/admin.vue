<script setup lang="ts">
import '../../diretorio/assets/diretorio.css'
import '../assets/painel.css'

definePageMeta({ middleware: 'painel', layout: false })
useHead({
  titleTemplate: (title) => (title ? `${title} · Painel` : 'Painel do Caminho Anglicano'),
  meta: [{ name: 'robots', content: 'noindex, nofollow' }, { name: 'theme-color', content: '#2f1d13' }],
})

const route = useRoute()
const { pendingTotal, loadHome } = usePanel()
const { account, leave } = usePanelAuth()
const onLogin = computed(() => route.path.endsWith('/login'))

const TABS = [
  { to: PANEL_PATH, label: 'Início', icon: 'home' },
  { to: `${PANEL_PATH}/caixa`, label: 'Caixa', icon: 'inbox' },
  { to: `${PANEL_PATH}/igrejas`, label: 'Igrejas', icon: 'church' },
  { to: `${PANEL_PATH}/jurisdicoes`, label: 'Jurisdições', icon: 'balance' },
  { to: `${PANEL_PATH}/historico`, label: 'Histórico', icon: 'history' },
] as const
const current = computed(() => TABS.findIndex((tab, index) => (index ? route.path.startsWith(tab.to) : route.path.replace(/\/$/, '') === tab.to)))

// A contagem aparece em qualquer tela, e se atualiza quando a pessoa volta para a aba.
const recount = () => document.visibilityState === 'visible' && !onLogin.value && loadHome().catch(() => null)
watch(onLogin, (login) => !login && recount(), { immediate: true })
onMounted(() => document.addEventListener('visibilitychange', recount))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', recount))
watchEffect(() => {
  // Um número no ícone do aplicativo, quando o painel está instalado.
  const badge = navigator as Navigator & { setAppBadge?: (count: number) => Promise<void> }
  void badge.setAppBadge?.(pendingTotal.value).catch(() => null)
})

const finding = ref(false)
const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
function onKey(event: KeyboardEvent) {
  if (onLogin.value || document.querySelector('dialog[open]')) return
  const command = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
  if (!command && (event.key !== '/' || typing(event.target))) return
  event.preventDefault()
  finding.value = true
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))
const openChurch = (slug: string) => {
  finding.value = false
  void navigateTo(`${PANEL_PATH}/igrejas/${slug}`)
}
async function exit() {
  await leave()
  await navigateTo(`${PANEL_PATH}/login`)
}
const title = computed(() => TABS[current.value]?.label ?? 'Painel')
</script>

<template>
  <div class="dir pn">
    <NuxtPage v-if="onLogin" />
    <template v-else>
      <a class="pn-skip" href="#painel">Pular para o conteúdo</a>
      <header class="pn-side">
        <NuxtLink :to="PANEL_PATH" class="pn-brand" aria-label="Início do painel"><DirLogo /><span>Caminho Anglicano<small>Painel</small></span></NuxtLink>
        <button type="button" class="pn-side-find" @click="finding = true"><PnIcon name="search" /><span>Buscar igreja</span><kbd>/</kbd></button>
        <nav aria-label="Painel" :style="{ '--n': current }" :class="{ 'is-none': current < 0 }">
          <NuxtLink v-for="(tab, index) in TABS" :key="tab.to" :to="tab.to" :aria-current="index === current ? 'page' : undefined">
            <PnIcon :name="tab.icon" /><span>{{ tab.label }}</span>
            <Transition name="pn-pop"><b v-if="tab.icon === 'inbox' && pendingTotal" :key="pendingTotal" class="pn-badge" :aria-label="`${pendingTotal} pendentes`">{{ pendingTotal > 99 ? '99+' : pendingTotal }}</b></Transition>
          </NuxtLink>
        </nav>
        <div class="pn-side-end">
          <a href="/igrejas" target="_blank" rel="noopener"><PnIcon name="external" /><span>Ver o site</span></a>
          <button type="button" :title="account" @click="exit"><PnIcon name="leave" /><span>Sair</span></button>
        </div>
      </header>
      <main id="painel" tabindex="-1" class="pn-main" :aria-label="title">
        <NuxtPage :transition="{ name: 'pn-page', mode: 'out-in' }" :page-key="(page) => (page.path.includes('/caixa') ? 'caixa' : page.path)" />
      </main>
      <PnSheet :open="finding" title="Buscar igreja" bare @close="finding = false"><PnChurchSearch autofocus @pick="openChurch($event.slug)" /></PnSheet>
    </template>
    <PnConfirm />
    <PnToasts />
  </div>
</template>
