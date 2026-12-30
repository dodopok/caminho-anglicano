/** Só estas cidades pedem artigo em português: "no Rio de Janeiro", "na Cidade do Cabo", "em Recife". */
const WITH_O = /^(rio de janeiro|porto|funchal|cairo)(,|$)/i
const WITH_A = /^cidade d/i

const join = (o: string, a: string, bare: string) => (city: string) => `${WITH_O.test(city) ? o : WITH_A.test(city) ? a : bare} ${city}`

/** "em Recife, PE", "na Cidade do Cabo". */
export const inCity = join('no', 'na', 'em')
/** "de Recife, PE", "da Cidade do Cabo". */
export const ofCity = join('do', 'da', 'de')
