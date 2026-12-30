import type { PanelHome } from '../../../lib/types'

export default defineEventHandler(() => callPanel<PanelHome>('directory_panel_home'))
