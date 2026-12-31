import { provideSpanishNames } from '../spanish-names'
import { en } from './en'
import { es } from './es'
import { provideText } from './index'
import { pt } from './pt'

/** Os três idiomas de uma vez, para o que roda fora de uma página: testes e programas. */
provideText('pt', pt)
provideText('en', en)
provideText('es', es)
provideSpanishNames()
