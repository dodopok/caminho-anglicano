import { z } from 'zod'

/**
 * O que o painel pode gravar. O banco guarda como vem e o site mostra direto, por isso
 * nada fora destas formas passa.
 */

const text = (max: number) => z.string().trim().min(1).max(max)
const webUrl = z.string().trim().max(600).refine((value) => /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(value), 'use um endereço que comece com https://')
const slug = z.string().regex(/^[a-z0-9-]{1,200}$/)
const code = z.string().regex(/^[A-Za-z0-9_-]{1,20}$/)

export const serviceSchema = z.union([
  z.object({ kind: z.literal('note'), label: text(400) }).strict(),
  z.object({
    day: z.number().int().min(0).max(6),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'use uma hora como 10:30'),
    label: text(160).optional(),
    language: code.optional(),
    weeks: z.array(z.union([z.literal(-1), z.number().int().min(1).max(5)])).min(1).max(5).optional(),
    kind: z.enum(['office', 'activity']).optional(),
  }).strict(),
])

const phone = z.string().trim().min(5).max(60)
const linksSchema = z.object({
  website: webUrl, instagram: webUrl, facebook: webUrl, youtube: webUrl, spotify: webUrl, bluesky: webUrl, phone, whatsapp: phone,
}).partial().strict()
const nullable = <T extends z.ZodRawShape>(shape: z.ZodObject<T>) =>
  z.object(Object.fromEntries(Object.entries(shape.shape).map(([key, value]) => [key, (value as z.ZodTypeAny).nullable()]))).strict()

const churchShape = {
  name: text(200),
  address: text(500).nullable(),
  postalCode: text(20).nullable(),
  city: text(120).nullable(),
  region: text(20).nullable(),
  area: text(160).nullable(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  approximate: z.literal(true).nullable(),
  unplaced: z.literal(true).nullable(),
  description: text(3000).nullable(),
  clergy: z.array(text(160)).min(1).max(30).nullable(),
  services: z.array(serviceSchema).min(1).max(60).nullable(),
  links: nullable(linksSchema),
  languages: z.array(code).min(1).max(20).nullable(),
  books: z.array(code).min(1).max(10).nullable(),
  features: z.object({ children: z.boolean(), access: z.boolean(), online: z.boolean() }).partial().strict().nullable(),
  organization: slug,
  diocese: slug.nullable(),
  closed: z.boolean(),
  unchecked: z.null(),
  checkedAt: z.string().regex(/^\d{4}-\d\d-\d\d$/),
  listedIn: z.null(),
  origins: z.partialRecord(z.enum(['place', 'contact', 'services', 'clergy', 'books', 'features', 'languages']), webUrl),
}

/** Uma correção: só o que muda. `null` apaga o dado. */
export const patchSchema = z.object({ ...churchShape, hidden: z.boolean(), sameAs: z.string().uuid() }).partial().strict()
  .refine((patch) => (patch.lat === undefined) === (patch.lng === undefined), 'o ponto no mapa precisa de latitude e longitude')

export const newChurchSchema = z.object(churchShape).partial().strict()
  .required({ name: true, lat: true, lng: true, organization: true })

const degrees = <T extends string>(values: readonly [T, ...T[]]) =>
  z.tuple([z.array(z.enum(values)).min(1).max(5), z.array(z.enum(values)).max(5)])
const answer = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value, sources: z.array(webUrl).max(10).optional(), note: text(600).optional() }).strict().nullable()
/** As posições. `null` tira a resposta própria. */
export const answersSchema = z.object({
  tradition: answer(degrees(['anglo-catholic', 'reformed', 'evangelical', 'charismatic', 'broad'])),
  worship: answer(degrees(['solemn', 'traditional', 'blended', 'informal'])),
  emphasis: answer(degrees(['eucharist', 'bible', 'spirit', 'service'])),
  ordination: answer(z.enum(['all', 'priests', 'deacons', 'men', 'varies'])),
  marriage: answer(z.enum(['inclusive', 'blessings', 'man-woman', 'two-teachings', 'discerning', 'varies'])),
}).partial().strict()

const inboxItem = z.object({ source: z.enum(['report', 'church']), id: z.string().uuid() }).strict()
/** Uma publicação pode resolver vários avisos da mesma igreja. */
const inboxItems = inboxItem.extend({ also: z.array(inboxItem).max(100).optional() }).strict()
const note = z.string().trim().max(2000).nullable().default(null)

export const saveBody = z.object({
  previousOrganization: slug.optional(),
  id: z.string().uuid(),
  patch: patchSchema.default({}),
  answers: answersSchema.default({}),
  reset: z.array(z.enum(Object.keys(churchShape) as [string, ...string[]])).max(30).default([]),
  inbox: inboxItems.nullable().default(null),
  note,
}).strict()

export const createBody = z.object({
  country: z.string().regex(/^[A-Z]{2,3}$/),
  data: newChurchSchema,
  answers: answersSchema.default({}),
  email: z.string().trim().email().max(255).nullable().default(null),
  inbox: inboxItem.nullable().default(null),
  note,
}).strict()

export const profileBody = z.object({
  answers: answersSchema.refine((answers) => Object.keys(answers).length > 0, 'nada mudou'),
  inbox: inboxItem.nullable().default(null),
}).strict()

export const markBody = z.object({
  items: z.array(inboxItem).min(1).max(100),
  status: z.enum(['approved', 'rejected']),
  note,
}).strict()

export const undoBody = z.object({ event: z.number().int().positive() }).strict()

export const refreshBody = z.object({ country: z.string().regex(/^[A-Z]{2,3}$/), slug }).strict()

const optional = z.string().trim().max(200).optional().transform((value) => value || null)
const page = { offset: z.coerce.number().int().min(0).max(100_000).default(0), limit: z.coerce.number().int().min(1).max(100).default(30) }
export const inboxQuery = z.object({
  kind: z.enum(['church', 'report', 'message']).optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  q: optional,
  ...page,
})
export const SEARCH_FILTERS = ['corrected', 'hidden', 'closed', 'untimed', 'unplaced', 'unchecked'] as const
export const searchQuery = z.object({
  q: optional,
  country: z.string().regex(/^[A-Z]{2,3}$/).optional(),
  region: optional,
  organization: optional,
  filter: z.enum(SEARCH_FILTERS).optional(),
  ...page,
})
export const historyQuery = z.object(page)
export const geocodeQuery = z.object({ q: z.string().trim().min(3).max(400), country: z.string().regex(/^[A-Z]{2,3}$/).optional() })
export const placeBody = z.object({ query: z.string().trim().min(3).max(200) }).strict()
