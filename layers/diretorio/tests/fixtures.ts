import type { City, Church, CountryPayload, CountrySummary, Organization } from '../lib/types'
import { createDirectory } from '../lib/directory'
import { citiesFrom } from '../lib/search'

export const church = (over: Partial<Church> = {}): Church => ({
  id: 'c1',
  number: 1,
  slug: 'paroquia-do-espirito-santo-recife',
  name: 'Paróquia do Espírito Santo',
  city: 'Recife',
  region: 'PE',
  address: 'Rua do Sossego, 100, Boa Vista, Recife',
  postalCode: '50050-080',
  lat: -8.06,
  lng: -34.89,
  organization: 'iab',
  fromSite: true,
  services: [
    { day: 0, time: '10:00' },
    { day: 0, time: '18:00' },
  ],
  ...over,
})

const organizations: Organization[] = [
  {
    slug: 'iab',
    acronym: 'IAB',
    names: { pt: 'Igreja Anglicana no Brasil', en: 'Anglican Church in Brazil', es: 'Iglesia Anglicana en Brasil' },
    answers: {
      tradition: { value: [['evangelical'], ['charismatic']], status: 'published' },
      ordination: { value: 'varies', status: 'published' },
      marriage: { value: 'man-woman', status: 'published' },
    },
  },
  {
    slug: 'ieab',
    acronym: 'IEAB',
    names: { pt: 'Igreja Episcopal Anglicana do Brasil', en: 'Episcopal Anglican Church of Brazil', es: 'Iglesia Episcopal Anglicana de Brasil' },
    answers: {
      tradition: { value: [['broad'], ['anglo-catholic']], status: 'published' },
      ordination: { value: 'all', status: 'published' },
      marriage: { value: 'inclusive', status: 'published' },
    },
  },
]

export const brazil: CountryPayload = {
  country: { code: 'BR', slug: 'brasil', slugEn: 'brazil', names: { pt: 'Brasil', en: 'Brazil', es: 'Brasil' }, coverage: 3, timezone: 'America/Sao_Paulo' },
  regions: [
    { code: 'PE', names: { pt: 'Pernambuco', en: 'Pernambuco', es: 'Pernambuco' } },
    { code: 'SP', names: { pt: 'São Paulo', en: 'São Paulo', es: 'São Paulo' } },
  ],
  organizations,
  dioceses: [],
  churches: [
    church(),
    church({
      id: 'c2',
      number: 2,
      slug: 'catedral-da-trindade-recife',
      name: 'Catedral da Santíssima Trindade',
      lat: -8.1,
      lng: -34.9,
      organization: 'ieab',
      services: [{ day: 0, time: '09:00' }],
    }),
    church({
      id: 'c3',
      number: 3,
      slug: 'sao-paulo-apostolo',
      name: 'Paróquia São João',
      city: 'São Paulo',
      region: 'SP',
      address: 'Rua Augusta, 1',
      postalCode: '01305-000',
      lat: -23.55,
      lng: -46.63,
      organization: 'ieab',
      languages: ['pt', 'en'],
      services: [],
    }),
  ],
  books: [],
}

export const unitedStates: CountryPayload = {
  country: {
    code: 'US',
    slug: 'estados-unidos',
    slugEn: 'us',
    names: { pt: 'Estados Unidos', en: 'United States', es: 'Estados Unidos' },
    coverage: 2,
    timezone: 'America/New_York',
  },
  regions: [{ code: 'NY', names: { pt: 'Nova York', en: 'New York', es: 'Nueva York' } }],
  organizations: [{ slug: 'tec', acronym: 'TEC', names: { pt: 'Igreja Episcopal', en: 'The Episcopal Church', es: 'Iglesia Episcopal' }, answers: {} }],
  dioceses: [
    {
      slug: 'tec-new-york',
      organization: 'tec',
      names: { pt: 'Nova York', en: 'New York', es: 'Nueva York' },
      city: 'New York',
      region: 'NY',
      lat: 40.71,
      lng: -74,
    },
  ],
  churches: [],
  books: [],
}

const summary = ({ country: { code, slug, slugEn, names, coverage } }: CountryPayload): CountrySummary => ({ code, slug, slugEn, names, coverage })

export const countries: CountrySummary[] = [
  summary(brazil),
  summary(unitedStates),
  { code: 'FR', slug: 'franca', slugEn: 'france', names: { pt: 'França', en: 'France', es: 'Francia' }, coverage: 1 },
]

export const directory = createDirectory(brazil, 'pt')

export const cities: City[] = citiesFrom(
  [
    ['Recife', 'PE', -8.05, -34.9],
    ['São Paulo', 'SP', -23.55, -46.63],
    ['Olinda', 'PE', -8.0, -34.85],
  ],
  directory,
)
