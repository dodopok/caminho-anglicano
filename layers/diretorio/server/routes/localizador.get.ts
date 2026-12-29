import { oldFinderPath } from '../../lib/routes'

/** O mapa antigo virou o diretório. Links guardados e o que está no Google continuam valendo. */
export default defineEventHandler((event) => sendRedirect(event, oldFinderPath(getQuery(event)), 301))
