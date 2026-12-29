<script setup lang="ts">
const { t, link } = useDirectory()
</script>

<template>
  <section class="band">
    <div class="in" style="max-width: 820px">
      <h1>{{ t.notFound.title }}</h1>
      <p style="margin-top: 12px">{{ t.notFound.text }}</p>
      <div class="hero dir-missing"><DirSearchBox /></div>
      <div class="ac">
        <NuxtLink class="bt p2" :to="link({ view: 'home' })">{{ t.home.title }}</NuxtLink>
        <NuxtLink class="bt p3" :to="link({ view: 'add' })"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
      </div>
    </div>
  </section>
</template>
