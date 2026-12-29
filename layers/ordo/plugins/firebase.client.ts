import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'

/**
 * Firebase is only used by the Portal do Ordo, but a plugin runs on every page of the
 * site. So this one only says how to start it: the SDK (and the Google sign-in frame it
 * opens) is downloaded the first time `useFirebaseAuth` needs it, never on public pages.
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  let starting: Promise<Auth> | undefined

  const firebase = {
    app: null as FirebaseApp | null,
    auth: null as Auth | null,
    load: () =>
      (starting ??= (async () => {
        const [{ getApp, getApps, initializeApp }, { getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')])
        const app = getApps().length
          ? getApp()
          : initializeApp({
              apiKey: config.public.firebaseApiKey,
              authDomain: config.public.firebaseAuthDomain,
              projectId: config.public.firebaseProjectId,
              storageBucket: config.public.firebaseStorageBucket,
              messagingSenderId: config.public.firebaseMessagingSenderId,
              appId: config.public.firebaseAppId
            })
        firebase.app = app
        firebase.auth = getAuth(app)
        return firebase.auth
      })())
  }

  return { provide: { firebase } }
})
