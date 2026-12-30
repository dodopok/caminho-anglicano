import { geocodeQuery } from '../../utils/panelSchemas'

/** Lugares possíveis para um endereço, em qualquer país. */
export default defineEventHandler((event) => {
  const { q, country } = queryOf(event, geocodeQuery)
  return searchAddress(q, country)
})
