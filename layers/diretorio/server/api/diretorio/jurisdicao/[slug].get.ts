import { getPresence } from '../../../utils/directory'

/** Os países de uma jurisdição, com as igrejas de cada um, para a folha dela (`lib/abroad.ts`). */
export default defineEventHandler((event) => getPresence(getRouterParam(event, 'slug')?.toLowerCase() ?? ''))
