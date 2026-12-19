// What `pnpm portal:shots` photographs, each at every width (1440 and 390 by
// default). Edit freely, or point the script at another list with
// `--routes path/to/list.mjs` (a module whose default export has this shape).
//
//   name       file name (without .png); a filter argument matches on it
//   path       the portal address, as an operator would open it
//   scenario   mock scenario per tab (mocks/index.mjs SCENARIOS); unset tabs are `normal`
//   click      optional: the accessible name of a button to press before the photo,
//              or { role, name } for another control (a switch)
//   select     optional: { name, value } — a <select> by its accessible name, set to
//              value before the photo
//   widths     optional: only these widths for this entry
//   fullPage   optional: false photographs only the screen (a dialog over the page)

export default [
  { name: 'visao-geral', path: '/portal-do-ordo' },
  { name: 'pessoas', path: '/portal-do-ordo?aba=pessoas' },
  { name: 'pratica', path: '/portal-do-ordo?aba=pratica' },
  { name: 'pratica-rosarios', path: '/portal-do-ordo?aba=pratica&secao=rosarios' },
  { name: 'pratica-rosarios-vazio', path: '/portal-do-ordo?aba=pratica&secao=rosarios', scenario: { prayed: 'vazio' } },
  { name: 'pratica-rosarios-sem-api', path: '/portal-do-ordo?aba=pratica&secao=rosarios', scenario: { prayed: 'sem-api' } },
  { name: 'negocio', path: '/portal-do-ordo?aba=negocio' },
  { name: 'operacao', path: '/portal-do-ordo?aba=operacao' },
  { name: 'operacao-revisao-terco', path: '/portal-do-ordo?aba=operacao&rosario=112' },
  { name: 'operacao-revisao-anglicano', path: '/portal-do-ordo?aba=operacao&rosario=101' },
  { name: 'operacao-regras', path: '/portal-do-ordo?aba=operacao&vista=regras', widths: [1440] },
  { name: 'operacao-semana', path: '/portal-do-ordo?aba=operacao&vista=semana' },
  { name: 'operacao-semana-trocar', path: '/portal-do-ordo?aba=operacao&vista=semana&semana=2026-12-06', widths: [1440] },

  { name: 'audio-visao-geral', path: '/portal-do-ordo?aba=audio' },
  { name: 'audio-cobertura', path: '/portal-do-ordo?aba=audio&secao=cobertura' },
  { name: 'audio-nova-geracao', path: '/portal-do-ordo?aba=audio&secao=nova-geracao' },
  { name: 'audio-cobertura-livro', path: '/portal-do-ordo?aba=audio&secao=cobertura&livro=loc_2015&biblia=naa' },
  { name: 'audio-execucoes', path: '/portal-do-ordo?aba=audio&secao=execucoes&execucao=1842' },
  { name: 'audio-nova-geracao-confirmar', path: '/portal-do-ordo?aba=audio&secao=nova-geracao&livro=loc_2015&biblia=naa', click: 'Conferir custo', widths: [1440] },
  { name: 'audio-nova-geracao-varios-livros', path: '/portal-do-ordo?aba=audio&secao=nova-geracao&livros=loc_2015,loc_2027,loc_2019_en,loc_1662_en' },
  { name: 'audio-nova-geracao-varios-livros-conferir', path: '/portal-do-ordo?aba=audio&secao=nova-geracao&livros=loc_2015,loc_2027,loc_2019_en,loc_1662_en', click: 'Conferir custo' },
  { name: 'audio-execucoes-lotes', path: '/portal-do-ordo?aba=audio&secao=execucoes&lote=7' },
  { name: 'audio-clips', path: '/portal-do-ordo?aba=audio&secao=clips', widths: [1440] },
  { name: 'audio-manutencao', path: '/portal-do-ordo?aba=audio&secao=manutencao', widths: [1440] },
  { name: 'audio-provedor-fora', path: '/portal-do-ordo?aba=audio', scenario: { audio: 'provedor-fora' } },
  { name: 'audio-saude-sem-api', path: '/portal-do-ordo?aba=audio', scenario: { audio: 'sem-saude' } },
  { name: 'audio-propostas-ajustar', path: '/portal-do-ordo?aba=audio', click: 'Ajustar' },

  { name: 'uso-resumo', path: '/portal-do-ordo?aba=uso' },
  { name: 'uso-recurso-oficio', path: '/portal-do-ordo?aba=uso&secao=recursos&recurso=office' },
  { name: 'uso-publico', path: '/portal-do-ordo?aba=uso&secao=publico', widths: [1440] },
  { name: 'uso-funis', path: '/portal-do-ordo?aba=uso&secao=funis', widths: [1440] },
  { name: 'uso-conteudo', path: '/portal-do-ordo?aba=uso&secao=conteudo', widths: [1440] },
  { name: 'uso-compartilhamentos', path: '/portal-do-ordo?aba=uso&secao=compartilhamentos' },
  { name: 'uso-compartilhamentos-santo-sem-dados', path: '/portal-do-ordo?aba=uso&secao=compartilhamentos', scenario: { usage: 'santo-sem-dados' } },
  { name: 'uso-compartilhamentos-rosarios', path: '/portal-do-ordo?aba=uso&secao=compartilhamentos', select: { name: 'O que o card leva', value: 'rosary' } },
  { name: 'uso-compartilhamentos-sem-rosario', path: '/portal-do-ordo?aba=uso&secao=compartilhamentos', scenario: { usage: 'api-sem-rosario' }, select: { name: 'O que o card leva', value: 'rosary' } },
  { name: 'uso-compartilhamentos-api-anterior', path: '/portal-do-ordo?aba=uso&secao=compartilhamentos', scenario: { usage: 'api-anterior' }, widths: [1440] },
  { name: 'uso-antes-do-resumo', path: '/portal-do-ordo?aba=uso&periodo=7d', scenario: { usage: 'antes-do-resumo' }, widths: [1440] },
  { name: 'uso-dias-faltando', path: '/portal-do-ordo?aba=uso', scenario: { usage: 'dias-faltando' }, widths: [1440] },

  { name: 'livros-galeria', path: '/portal-do-ordo?aba=livros' },
  { name: 'livros-detalhe', path: '/portal-do-ordo?aba=livros&livro=loc_2015' },
  { name: 'livros-ranking', path: '/portal-do-ordo?aba=livros&vista=ranking' },
  { name: 'livros-pre-lancamento', path: '/portal-do-ordo?aba=livros&livro=loc_2027' },
  { name: 'livros-sem-api', path: '/portal-do-ordo?aba=livros', scenario: { books: 'sem-api' } },
  { name: 'livros-sem-api-detalhe', path: '/portal-do-ordo?aba=livros&livro=loc_2015', scenario: { books: 'sem-api' }, widths: [1440] },

  { name: 'flags-lista', path: '/portal-do-ordo?aba=flags' },
  { name: 'flags-detalhe', path: '/portal-do-ordo?aba=flags&flag=prayer_groups' },
  { name: 'flags-nova', path: '/portal-do-ordo?aba=flags&vista=nova' },
  { name: 'flags-apagar', path: '/portal-do-ordo?aba=flags&flag=prayer_groups', click: 'Apagar', fullPage: false },
  { name: 'flags-lancar-livro', path: '/portal-do-ordo?aba=flags&flag=prayer_book_loc_2027', click: 'Lançar…', fullPage: false },
  { name: 'flags-desligar', path: '/portal-do-ordo?aba=flags', click: { role: 'switch', name: 'Narração do ofício: ligada. Mudar a regra geral' }, fullPage: false },
  { name: 'flags-agendadas', path: '/portal-do-ordo?aba=flags', scenario: { flags: 'agendadas' } },
  { name: 'flags-porcentagem', path: '/portal-do-ordo?aba=flags&flag=new_calendar', scenario: { flags: 'porcentagem' } },
  { name: 'flags-sem-api', path: '/portal-do-ordo?aba=flags', scenario: { flags: 'sem-api' } },

  { name: 'login', path: '/portal-do-ordo/login?mock=sem-sessao' }
]
