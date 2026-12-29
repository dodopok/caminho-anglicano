<script setup lang="ts">
import type { ChurchDraft } from '../lib/add-church'

/** Como a igreja vai aparecer na busca, enquanto a pessoa preenche. */
defineProps<{ draft: ChurchDraft; country: string; organization: string }>()
const { t } = useDirectory()
</script>

<template>
  <aside class="previa">
    <h3>{{ t.add.preview }}</h3>
    <div class="ig">
      <div class="ab">
        <span class="nm">{{ draft.name || t.add.name }}</span>
        <span class="dt">{{ [draft.city || t.add.city, country, organization].filter(Boolean).join(' · ') }}</span>
        <span class="ho" :class="{ n: !draft.services.length }"
          ><DirIcon name="clock" /><span>{{
            draft.services.length ? draft.services.map(([day, time]) => `${t.days.short[day]} ${time}`).join(', ') : t.church.noTimes
          }}</span></span
        >
      </div>
    </div>
  </aside>
</template>
