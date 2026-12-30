import type { CountrySummary } from '../../../../diretorio/lib/types'

export default defineEventHandler(() => callPanel<CountrySummary[]>('directory_countries'))
