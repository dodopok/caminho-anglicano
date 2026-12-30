<script setup lang="ts">
const { question } = usePanel()
</script>

<template>
  <PnSheet :open="Boolean(question)" :title="question?.title ?? ''" @close="question?.answer(false)">
    <template v-if="question">
      <p v-if="question.text" class="pn-sheet-text">{{ question.text }}</p>
      <div class="pn-actions">
        <button type="button" class="bt p3" @click="question.answer(false)">{{ question.no ?? 'Voltar' }}</button>
        <button type="button" class="bt" :class="question.danger ? 'pn-danger' : 'p1'" autofocus @click="question.answer(true)">{{ question.yes }}</button>
      </div>
    </template>
  </PnSheet>
</template>
