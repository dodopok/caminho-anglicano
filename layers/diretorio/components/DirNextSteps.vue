<script setup lang="ts">
/** Quem chega pelo Google cai direto numa página: daqui dá para buscar ou responder ao quiz. */
const { t, link, directory } = useDirectory()
</script>

<template>
  <section class="band soft dir-next">
    <div class="in">
      <div>
        <h2>{{ t.home.title }}</h2>
        <DirSearchBox v-if="directory.country.coverage > 1" />
      </div>
      <div class="ac">
        <NuxtLink class="bt p2" :to="link({ view: 'quiz' })"><DirIcon name="compass" />{{ t.home.quizTitle }}</NuxtLink>
        <NuxtLink class="bt p3" :to="link({ view: 'add' })"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
      </div>
    </div>
  </section>
</template>
