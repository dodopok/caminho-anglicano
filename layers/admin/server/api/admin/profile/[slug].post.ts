import { profileBody } from '../../../utils/panelSchemas'

/** Posições de uma jurisdição ou diocese. */
export default defineEventHandler(async (event) => {
  const { answers, inbox } = await bodyOf(event, profileBody)
  return callPanel<{ event: number }>('directory_panel_profile', {
    p_organization: getRouterParam(event, 'slug') ?? '', p_answers: answers, p_inbox: inbox, p_actor: await requireAdmin(event),
  })
})
