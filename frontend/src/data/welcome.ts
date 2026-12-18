/** The welcome guide shown on a person's first sign-in. The backend remembers who has seen it. */
import { api } from '../api'
import { createStore } from './createStore'

/** Whether the guide is on the screen. */
export const welcomeStore = createStore(false)

export const readWelcomeSeen = () => api<{ seen: boolean }>('GET', '/workspace/welcome')

export const markWelcomeSeen = () => api('POST', '/workspace/welcome')
