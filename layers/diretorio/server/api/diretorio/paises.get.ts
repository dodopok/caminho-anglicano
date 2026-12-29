import { getCountries } from '../../utils/directory'

/** Todos os países, com o quanto já temos de cada um. */
export default defineEventHandler(() => getCountries())
