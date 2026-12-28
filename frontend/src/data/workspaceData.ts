import { reloadBoards } from './boards'
import { reloadDetails } from './cardDetails'
import { createStore } from './createStore'
import { getKanbanTenant, reloadKanban } from './kanban'
import { reloadPeople } from './people'
import { reloadProfile, reloadTimeZones } from './workspaceProfile'

/** False while the boards and cards are still on their way, so a page does not call a board missing too early. */
export const workspaceLoadedStore = createStore(false)

/**
 * Loads what a signed-in client person sees: the people, the boards they may open, and the stages and cards of
 * those boards. Called right after sign-in (and after a page refresh). The screens read the stores, so they
 * fill in as the answers arrive. The backend decides what each person may see.
 */
export function loadWorkspaceData(): Promise<unknown> {
  workspaceLoadedStore.set(false)
  // The time zone first: it decides the day of everything read after it.
  const inZone = reloadTimeZones(getKanbanTenant())
    .catch(() => undefined)
    .then(() => Promise.allSettled([reloadPeople(), reloadKanban(), reloadProfile(getKanbanTenant())]))
  return Promise.allSettled([inZone, reloadBoards()]).then(() => {
    workspaceLoadedStore.set(true)
    return reloadDetails().catch(() => undefined)
  })
}
