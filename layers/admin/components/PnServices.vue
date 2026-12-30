<script setup lang="ts">
import type { Service } from '../../diretorio/lib/types'
import { DAYS, serviceText } from '../lib/services'

/** Cultos da semana: cada linha é um horário, e a semana do mês só aparece quando precisa. */
const services = defineModel<Service[]>({ required: true })

const keys = new WeakMap<object, number>()
let last = 0
const keyOf = (service: Service) => keys.get(service) ?? (keys.set(service, ++last), last)

const USUAL = ['08:00', '09:00', '10:00', '11:00', '18:00', '19:00', '19:30']
const taken = computed(() => new Set(services.value.filter((service) => service.day === 0 && !service.kind).map((service) => service.time)))
const list = useTemplateRef<HTMLElement>('list')
async function add(service: Service) {
  services.value = [...services.value, service]
  await nextTick()
  if (!service.time) list.value?.querySelector<HTMLInputElement>('li:last-child input[type=time]')?.focus()
}
const remove = (service: Service) => (services.value = services.value.filter((other) => other !== service))
const WEEKS = [1, 2, 3, 4, 5, -1]
function toggleWeek(service: Service, week: number) {
  const weeks = service.weeks?.includes(week) ? service.weeks.filter((other) => other !== week) : [...(service.weeks ?? []), week]
  service.weeks = weeks.length ? weeks.sort((a, b) => (a < 0 ? 9 : a) - (b < 0 ? 9 : b)) : undefined
}
const opened = ref<Set<number>>(new Set())
const showsWeeks = (service: Service) => Boolean(service.weeks?.length) || opened.value.has(keyOf(service))
function setWeekly(service: Service, weekly: boolean) {
  if (weekly) {
    service.weeks = undefined
    opened.value.delete(keyOf(service))
  }
  else opened.value.add(keyOf(service))
}
const setLabel = (service: Service, label: string) => (service.label = label || undefined)
const setKind = (service: Service, kind: string) => (service.kind = (kind || undefined) as Service['kind'])
</script>

<template>
  <div ref="list" class="pn-services">
    <TransitionGroup name="pn-row" tag="ul">
      <li v-for="service in services" :key="keyOf(service)" class="pn-service">
        <template v-if="service.kind === 'note'">
          <label class="pn-field pn-grow"><span>Recado sobre os horários</span><input v-model="service.label" maxlength="400" /></label>
        </template>
        <template v-else>
          <label class="pn-field"><span>Dia</span>
            <select v-model.number="service.day"><option v-for="(day, index) in DAYS" :key="day" :value="index">{{ day }}</option></select>
          </label>
          <label class="pn-field"><span>Hora</span><input v-model="service.time" type="time" required /></label>
          <label class="pn-field pn-grow"><span>Nome do culto</span><input :value="service.label" maxlength="160" placeholder="Se tiver" @input="setLabel(service, ($event.target as HTMLInputElement).value)" /></label>
          <label class="pn-field"><span>O que é</span>
            <select :value="service.kind ?? ''" @change="setKind(service, ($event.target as HTMLSelectElement).value)">
              <option value="">Culto</option><option value="activity">Outra atividade</option><option value="office">Secretaria</option>
            </select>
          </label>
          <div class="pn-weeks">
            <div class="pn-seg" role="group" aria-label="Com que frequência">
              <button type="button" :aria-pressed="!showsWeeks(service)" @click="setWeekly(service, true)">Toda semana</button>
              <button type="button" :aria-pressed="showsWeeks(service)" @click="setWeekly(service, false)">Só em algumas</button>
            </div>
            <div v-if="showsWeeks(service)" class="pn-chips pn-pop">
              <button v-for="week in WEEKS" :key="week" type="button" class="chip" :aria-pressed="Boolean(service.weeks?.includes(week))" @click="toggleWeek(service, week)">{{ week < 0 ? 'Última' : `${week}ª` }}</button>
            </div>
          </div>
        </template>
        <button type="button" class="pn-round pn-service-x" :aria-label="`Tirar ${serviceText(service)}`" @click="remove(service)"><PnIcon name="trash" /></button>
      </li>
    </TransitionGroup>
    <p v-if="!services.length" class="mut">Sem horário. O site diz “Horário não informado”.</p>
    <div class="pn-quick">
      <span class="mut">Domingo:</span>
      <button v-for="time in USUAL" :key="time" type="button" class="chip" :disabled="taken.has(time)" @click="add({ day: 0, time })"><PnIcon name="plus" />{{ time }}</button>
      <button type="button" class="chip" @click="add({ day: 0, time: '' })"><PnIcon name="plus" />Outro horário</button>
    </div>
  </div>
</template>
