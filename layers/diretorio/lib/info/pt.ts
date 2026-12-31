import { EMAIL_LINK, INSTAGRAM_LINK } from './contact'
import type { InfoPages } from './index'

export const infoPt: InfoPages = {
  data: {
    points: [
      'Usamos dados públicos e abertos. Parte deles é interpretação nossa.',
      'Pode haver erro ou informação antiga. Confirme com a igreja antes de ir.',
      'Qualquer pessoa pode pedir correção, sem cadastro e sem custo.',
      'Este site não é canal oficial de nenhuma igreja, diocese ou jurisdição.',
    ],
    sections: [
      {
        title: 'De onde vêm',
        blocks: [
          'Reunimos o que já está público:',
          [
            'os sites das igrejas, dioceses e jurisdições;',
            'as listas e os diretórios de igrejas;',
            'a base aberta da [Overture Maps Foundation](https://overturemaps.org), com endereços, telefones e sites de lugares do mundo todo;',
            'serviços de mapa, para endereço e localização;',
            'o que igrejas e visitantes cadastram ou corrigem aqui.',
          ],
          'Quando temos o link da fonte, ele aparece na página, junto da informação.',
        ],
      },
      {
        title: 'O que é interpretação nossa',
        blocks: [
          'Para comparar igrejas, lemos o que elas publicam e resumimos em categorias: o estilo do culto, a ênfase, a tradição, quem pode ser ordenado e como entendem o casamento. Todo resumo perde detalhes.',
          'Grande parte dessa leitura é feita com programas e inteligência artificial, e nem tudo foi conferido por uma pessoa. Pode acontecer de uma frase ser mal entendida, de a página lida ser antiga ou de uma igreja ser confundida com outra de nome parecido.',
          'Onde está escrito “leitura nossa”, é interpretação, e não declaração oficial. O que vale para uma diocese ou jurisdição também pode não valer para cada comunidade dela.',
        ],
      },
      {
        title: 'O que pode estar errado',
        blocks: [
          'Igrejas mudam de horário, de endereço, de clero e até de jurisdição, e nem sempre ficamos sabendo. Por isso:',
          [
            'avisamos na página quando os dados ainda não foram conferidos com a igreja;',
            'mostramos a data da última atualização, quando a temos;',
            'dizemos que não encontramos uma posição pública, em vez de supor.',
          ],
          'Antes de visitar, confirme o horário e o endereço com a igreja. Se o que está aqui for diferente do que ela diz, vale o que ela diz.',
        ],
      },
      {
        title: 'Sem vínculo oficial',
        blocks: [
          'Aparecer aqui não quer dizer que a igreja autorizou, apoia ou faz parte deste projeto. Também não falamos em nome de nenhuma delas.',
          'Nomes, logos e marcas pertencem a cada igreja e servem só para identificá-la. Se a sua prefere outro logo, ou nenhum, [peça a troca](corrections).',
        ],
      },
      {
        title: 'Créditos das fontes',
        blocks: [
          [
            'Lugares: [Overture Maps Foundation](https://overturemaps.org), com dados da Meta, da Microsoft e de outros participantes, licença [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/). A base inclui lugares da Foursquare (Copyright 2024 Foursquare Labs, Inc.), licença [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).',
            'Canadá: [Find a Church](https://findachurch.ca), a lista nacional da Igreja Anglicana do Canadá, e as listas das dioceses.',
            'Inglaterra, Ilha de Man, Jersey, Guernsey e resto da Europa: [A Church Near You](https://www.achurchnearyou.com), o buscador oficial da Igreja da Inglaterra. As igrejas da Igreja Episcopal na Europa vêm do [mapa dela](https://www.episcopalassetmap.org) e dos sites das igrejas.',
            'Escócia: [Church Finder](https://www.scotland.anglican.org/church-finder/), a lista oficial da Igreja Episcopal Escocesa, a lista da Diocese de Argyll and The Isles e os sites das igrejas.',
            'País de Gales: a lista de igrejas da [Church in Wales](https://www.churchinwales.org.uk). Parte dos pontos no mapa: Designated Historic Asset GIS Data, The Welsh Historic Environment Service (Cadw), 2026, licença [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).',
            'Irlanda: as listas da [Church of Ireland](https://www.ireland.anglican.org) e das suas dioceses. Parte dos pontos no mapa: [National Inventory of Architectural Heritage](https://www.buildingsofireland.ie), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br), e, na Irlanda do Norte, a lista de prédios tombados do Department for Communities, licença [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).',
            'Nova Zelândia, África do Sul e México: as listas das dioceses e das outras jurisdições, e os sites das igrejas.',
            'Moçambique e Angola: a [ALMA](https://www.almalink.org), a ligação da Diocese de Londres com as igrejas dos dois países. Sri Lanka, Malásia, Singapura, Taiwan, Japão, Coreia do Sul, Hong Kong, Macau, Filipinas, Bermudas, Jamaica e Ilhas Cayman: as listas das dioceses e os sites das igrejas.',
            'América Central, Caribe e América do Sul: o [mapa da Igreja Episcopal](https://www.episcopalassetmap.org) (Honduras, Haiti, República Dominicana, Equador, Colômbia e Venezuela), a [Friends of the Episcopal Church of Cuba](https://www.friendsofeccuba.org), as listas das dioceses e a Overture Maps.',
            'Mianmar, Indonésia, Tailândia, Bangladesh, Camboja, Vietnã, Laos, Oriente Médio, Egito, Norte da África e Etiópia: as listas das dioceses, os sites das igrejas, a [Wikipédia](https://en.wikipedia.org), licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br), e a Overture Maps.',
            'África, Pacífico, Índia e Paquistão: as listas das dioceses (entre elas Kitale, Butere, Thika, Kirinyaga, Bondo e Embu, no Quênia; Kagera, Kondoa e Masasi, na Tanzânia; Lagos, Sekondi, Lago Maláui, Polinésia, Kerala Central, Karnataka Central, Faisalabad, Peshawar e Hyderabad), os sites das igrejas, a Overture Maps e, em Santa Helena, a [Wikipédia](https://en.wikipedia.org), licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br). Em vários desses países só uma parte das dioceses publica a sua lista.',
            'Austrália: as listas das dioceses, o [Anglican Church of Australia Directory](https://www.anglicandirectoryaustralia.com.au) e os sites das igrejas.',
            'Endereços da Austrália: G-NAF © Geoscape Australia, licenciado pela Commonwealth of Australia sob a [Open Geo-coded National Address File End User Licence Agreement](https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf). Da Nova Zelândia: [Land Information New Zealand](https://www.linz.govt.nz), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br).',
            'Condados, regiões e códigos postais do Reino Unido: contém dados da Ordnance Survey, © Crown copyright and database right 2026, do Royal Mail, © Royal Mail copyright and database right 2026, e do National Statistics, © Crown copyright and database right 2026, licença [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Parte dos pontos pelo código postal veio do [postcodes.io](https://postcodes.io).',
            'Estados Unidos, Porto Rico e Ilhas Virgens: [mapa da Igreja Episcopal](https://www.episcopalassetmap.org), as listas das outras jurisdições e das dioceses, e os sites das igrejas.',
            'Pontos no mapa de algumas igrejas da Europa, da África, da Ásia, da América Latina e de Bermudas: © participantes do [OpenStreetMap](https://www.openstreetmap.org/copyright), licença [ODbL](https://opendatacommons.org/licenses/odbl/).',
            'CEPs do Brasil: [Cadastro Nacional de Endereços para Fins Estatísticos](https://www.ibge.gov.br/estatisticas/sociais/populacao/38734-cadastro-nacional-de-enderecos-para-fins-estatisticos.html), Censo Demográfico 2022, IBGE.',
            'Cidades e outros códigos postais: [GeoNames](https://www.geonames.org), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br).',
            'Mapas: [@svg-maps/brazil](https://github.com/VictorCazanave/svg-maps), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br), e [Natural Earth](https://www.naturalearthdata.com), em domínio público.',
          ],
          'Selecionamos, completamos e corrigimos esses dados. Quem os publicou não responde por este site.',
        ],
      },
    ],
  },
  policy: {
    points: [
      'Não colocamos uma jurisdição acima de outra.',
      'Uma posição de doutrina nunca vem do nome da igreja: mostramos a fonte ou avisamos que a leitura é nossa.',
      'Ninguém paga para aparecer, nem para aparecer melhor.',
      'Não publicamos acusações nem a vida pessoal de ninguém.',
    ],
    sections: [
      {
        title: 'Quem entra',
        blocks: [
          'Entram as igrejas que se apresentam como anglicanas, ou como episcopais de tradição anglicana, façam ou não parte da Comunhão Anglicana.',
          'Aparecer aqui não é um julgamento sobre a validade das ordens, a sucessão dos bispos ou a comunhão com Cantuária. Não aparecer também não é: pode ser só uma igreja que ainda não encontramos.',
          'Quando não achamos a jurisdição de uma igreja, dizemos isso, em vez de supor.',
        ],
      },
      {
        title: 'Quem responde pelo site',
        blocks: [`O Caminho Anglicano e o Rev. Douglas Araujo. Fale com a gente por ${EMAIL_LINK} ou pelo Instagram, ${INSTAGRAM_LINK}.`],
      },
      {
        title: 'Como tratamos as diferenças',
        blocks: [
          'Anglicanos discordam entre si sobre ordenação, casamento, liturgia e autoridade. Procuramos descrever cada posição com palavras que a própria igreja reconheça, sem dizer quem tem razão.',
          'A ordem em que respostas, filtros, igrejas ou jurisdições aparecem não indica preferência.',
          'Contamos a origem de uma jurisdição quando isso ajuda a entendê-la, sem tomar partido em separações e disputas.',
        ],
      },
      {
        title: 'Como funciona o questionário',
        blocks: [
          'O resultado compara as suas respostas com o que encontramos sobre cada igreja e considera a distância. Ele não mede qual igreja é melhor, mais fiel ou mais anglicana.',
          'Quando não achamos uma posição pública, o resultado diz isso, em vez de tratar como discordância.',
          'É um ponto de partida para a conversa e a visita, e não um conselho pastoral.',
        ],
      },
      {
        title: 'O que não publicamos',
        blocks: [
          [
            'acusações e processos contra pessoas ou igrejas;',
            'vida pessoal, família, saúde ou opinião política de membros do clero;',
            'dados de membros e visitantes.',
          ],
          'Do clero, mostramos só o nome e a função, como a igreja publica.',
        ],
      },
      {
        title: 'Independência',
        blocks: [
          'Igrejas, dioceses e jurisdições não pagam para aparecer, para subir na lista nem para mudar uma descrição.',
          'O [Ordo](https://www.oficio.app), aplicativo de oração que divulgamos aqui, é do mesmo projeto.',
        ],
      },
      {
        title: 'Quando erramos',
        blocks: [
          'Corrigimos. Qualquer pessoa pode avisar, e a igreja ou jurisdição citada pode mandar a própria descrição. O caminho está em [Correções e remoções](corrections).',
        ],
      },
    ],
  },
  corrections: {
    points: [
      'Qualquer pessoa pode pedir, sem cadastro e sem custo.',
      'Conferimos a fonte antes de mudar a página.',
      'A igreja pode corrigir, completar ou pedir para sair.',
    ],
    sections: [
      {
        title: 'O jeito mais rápido',
        blocks: [
          'Na página de cada igreja e jurisdição há botões de “Está errado?”. Você diz como é o certo e como sabe, sem precisar de cadastro. Para qualquer outro pedido, use o formulário desta página.',
        ],
      },
      {
        title: 'O que ajuda',
        blocks: [
          [
            'o nome da igreja e a cidade, ou o link da página;',
            'qual é a informação certa;',
            'um link ou documento público que mostre isso;',
            'o seu e-mail, se quiser resposta.',
          ],
        ],
      },
      {
        title: 'Se você fala pela igreja ou jurisdição',
        blocks: [
          'Diga a sua função e deixe um contato oficial, para confirmarmos. Você pode corrigir os dados, mandar uma descrição com as suas palavras, trocar o logo ou pedir para a página sair.',
          'Numa questão de posição, como ordenação ou casamento, a declaração pública da própria igreja vale mais do que a nossa leitura.',
        ],
      },
      {
        title: 'Se é sobre você',
        blocks: [
          'Se o seu nome ou contato aparece aqui, você pode pedir para corrigir ou tirar. Esse direito está na Lei Geral de Proteção de Dados (LGPD) e em leis parecidas de outros países. Escolha “Tirar um dado pessoal” no formulário.',
        ],
      },
      {
        title: 'O que acontece depois',
        blocks: [
          'O pedido chega à nossa equipe. Conferimos a fonte, mudamos a página se for o caso e, se você deixou e-mail, usamos só para responder.',
          'Se as fontes discordam entre si, a da própria igreja vem primeiro.',
        ],
      },
      {
        title: 'Prefere falar direto?',
        blocks: [`Escreva para ${EMAIL_LINK} ou mande mensagem no Instagram, ${INSTAGRAM_LINK}.`],
      },
    ],
  },
  terms: {
    points: [
      'O site é grátis e informativo, sem garantia de que tudo esteja certo.',
      'Não há conta nem senha. O que você salva fica no seu aparelho.',
      'Usamos estatísticas de visita do Google e da Vercel.',
      'Você pode pedir para ver, corrigir ou apagar os seus dados.',
    ],
    sections: [
      {
        title: 'O que é este site',
        blocks: [
          'Um diretório grátis para ajudar a encontrar igrejas anglicanas. Ao usar, você concorda com estes termos.',
          'As informações são gerais e podem ter erro, como explicamos em [Sobre os dados](data). Confirme com a igreja antes de viajar, doar ou tomar qualquer decisão com base nelas.',
        ],
      },
      {
        title: 'Responsabilidade',
        blocks: [
          'O site é oferecido como está, sem garantia de que as informações estejam completas, corretas ou atuais, nem de que ele esteja sempre no ar. Nos limites da lei, não respondemos por prejuízos causados por isso.',
          'Não representamos as igrejas listadas e não respondemos pelo que elas ensinam, publicam ou fazem. Os links levam a sites de terceiros, com regras próprias.',
        ],
      },
      {
        title: 'O que você envia',
        blocks: [
          'Os dados de um cadastro ou de uma correção podem ser publicados depois de conferidos. O seu e-mail não aparece no site.',
          'Envie só o que for verdadeiro e público. Não mande dados pessoais de outras pessoas.',
        ],
      },
      {
        title: 'O que fica no seu aparelho',
        blocks: [
          'Isto fica guardado só no seu navegador. Para apagar, limpe os dados do site nas configurações dele.',
          [
            'as igrejas salvas;',
            'as respostas do quiz;',
            'as buscas recentes, e o país e a língua escolhidos;',
            'o rascunho de um cadastro;',
            'os avisos e as confirmações que você já fez.',
          ],
          '“Perto de mim” só usa a localização com a sua permissão, e o cálculo da distância é feito no próprio aparelho.',
        ],
      },
      {
        title: 'O que chega até nós',
        blocks: [
          [
            'Estatísticas: o Google Analytics e o Vercel Analytics registram as páginas visitadas, os cliques nos convites do Ordo, o tipo de aparelho e a região aproximada. O endereço de uma busca inclui a cidade e os filtros escolhidos; em “Perto de mim”, inclui um ponto arredondado para cerca de 1 km.',
            'Cadastros, avisos e pedidos: guardamos o que você escreveu e, se deixou, o e-mail, para conferir e responder.',
            'Confirmações: o botão “Está tudo certo” registra nas estatísticas qual igreja foi confirmada.',
            'Acesso: como em qualquer site, o servidor recebe o endereço IP. Ele também serve para barrar envios de robôs e, na entrada do site, para abrir a busca no país da conexão. O país e a língua que você escolher ficam em cookies nossos, para o site abrir assim na próxima vez.',
          ],
          'O Google Analytics usa cookies. Você pode bloqueá-los no navegador, e o site continua funcionando.',
        ],
      },
      {
        title: 'Quem recebe esses dados',
        blocks: [
          'Serviços de que o site depende recebem parte deles e podem ficar fora do Brasil: Vercel (hospedagem e estatísticas), Supabase (banco de dados), Google (estatísticas e letras do site), OpenFreeMap (as ruas do mapa, quando você o aproxima: ele recebe o endereço IP e a área mostrada) e Telegram (aviso à equipe sobre cadastros e pedidos).',
          'Não vendemos dados.',
        ],
      },
      {
        title: 'Os seus direitos',
        blocks: [
          `Você pode perguntar quais dados seus temos e pedir para corrigir ou apagar, como prevê a Lei Geral de Proteção de Dados (LGPD). Use o formulário de [Correções e remoções](corrections) ou escreva para ${EMAIL_LINK}.`,
        ],
      },
      {
        title: 'Quem é o responsável',
        blocks: [
          `O Caminho Anglicano, projeto feito no Brasil, e o Rev. Douglas Araujo. O contato para qualquer assunto, inclusive os seus dados, é ${EMAIL_LINK} ou o Instagram ${INSTAGRAM_LINK}.`,
          'Vale a lei brasileira, sem tirar os direitos que a lei do seu país garante a você.',
          'Estes textos podem mudar. A data no alto da página mostra a última mudança.',
        ],
      },
    ],
  },
}
