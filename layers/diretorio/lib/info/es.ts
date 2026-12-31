import { EMAIL_LINK, INSTAGRAM_LINK } from './contact'
import type { InfoPages } from './index'

export const infoEs: InfoPages = {
  data: {
    points: [
      'Usamos datos públicos y abiertos. Una parte es interpretación nuestra.',
      'Puede haber errores o información antigua. Confírmalo con la iglesia antes de ir.',
      'Cualquier persona puede pedir una corrección, sin registrarse y sin costo.',
      'Este sitio no es un canal oficial de ninguna iglesia, diócesis o jurisdicción.',
    ],
    sections: [
      {
        title: 'De dónde vienen',
        blocks: [
          'Reunimos lo que ya es público:',
          [
            'los sitios web de las iglesias, diócesis y jurisdicciones;',
            'las listas y los directorios de iglesias;',
            'la base abierta de la [Overture Maps Foundation](https://overturemaps.org), con direcciones, teléfonos y sitios web de lugares de todo el mundo;',
            'servicios de mapas, para la dirección y la ubicación;',
            'lo que iglesias y visitantes añaden o corrigen aquí.',
          ],
          'Cuando tenemos el enlace de la fuente, aparece en la página, junto a la información.',
        ],
      },
      {
        title: 'Qué es interpretación nuestra',
        blocks: [
          'Para comparar iglesias, leemos lo que ellas publican y lo resumimos en categorías: el estilo del culto, el énfasis, la tradición, quién puede ser ordenado y cómo entienden el matrimonio. Todo resumen pierde detalles.',
          'Gran parte de esa lectura se hace con programas e inteligencia artificial, y no todo lo ha revisado una persona. Puede ocurrir que una frase se entienda mal, que la página leída sea antigua o que una iglesia se confunda con otra de nombre parecido.',
          'Donde dice “lectura nuestra”, es interpretación, no una declaración oficial. Lo que vale para una diócesis o jurisdicción también puede no valer para cada una de sus comunidades.',
        ],
      },
      {
        title: 'Qué puede estar mal',
        blocks: [
          'Las iglesias cambian de horario, de dirección, de clero y hasta de jurisdicción, y no siempre nos enteramos. Por eso:',
          [
            'avisamos en la página cuando los datos aún no se han confirmado con la iglesia;',
            'mostramos la fecha de la última actualización, cuando la tenemos;',
            'decimos que no encontramos una posición pública, en vez de suponerla.',
          ],
          'Antes de visitarla, confirma el horario y la dirección con la iglesia. Si lo que ves aquí es distinto de lo que ella dice, vale lo que ella dice.',
        ],
      },
      {
        title: 'Sin vínculo oficial',
        blocks: [
          'Aparecer aquí no quiere decir que la iglesia haya autorizado este proyecto, lo apoye o forme parte de él. Tampoco hablamos en nombre de ninguna.',
          'Los nombres, logos y marcas pertenecen a cada iglesia y sirven solo para identificarla. Si la tuya prefiere otro logo, o ninguno, [pide el cambio](corrections).',
        ],
      },
      {
        title: 'Créditos de las fuentes',
        blocks: [
          [
            'Lugares: [Overture Maps Foundation](https://overturemaps.org), con datos de Meta, Microsoft y otros participantes, licencia [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/). La base incluye lugares de Foursquare (Copyright 2024 Foursquare Labs, Inc.), licencia [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).',
            'Canadá: [Find a Church](https://findachurch.ca), la lista nacional de la Iglesia Anglicana de Canadá, y las listas de las diócesis.',
            'Inglaterra, Isla de Man, Jersey, Guernsey y resto de Europa: [A Church Near You](https://www.achurchnearyou.com), el buscador oficial de la Iglesia de Inglaterra. Las iglesias de la Iglesia Episcopal en Europa vienen de [su mapa](https://www.episcopalassetmap.org) y de los sitios web de las iglesias.',
            'Escocia: [Church Finder](https://www.scotland.anglican.org/church-finder/), la lista oficial de la Iglesia Episcopal Escocesa, la lista de la Diócesis de Argyll and The Isles y los sitios web de las iglesias.',
            'Gales: la lista de iglesias de la [Church in Wales](https://www.churchinwales.org.uk). Parte de los puntos del mapa: Designated Historic Asset GIS Data, The Welsh Historic Environment Service (Cadw), 2026, licencia [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).',
            'Irlanda: las listas de la [Church of Ireland](https://www.ireland.anglican.org) y de sus diócesis. Parte de los puntos del mapa: [National Inventory of Architectural Heritage](https://www.buildingsofireland.ie), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), y, en Irlanda del Norte, la lista de edificios protegidos del Department for Communities, licencia [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).',
            'Nueva Zelanda, Sudáfrica y México: las listas de las diócesis y de las otras jurisdicciones, y los sitios web de las iglesias.',
            'Mozambique y Angola: [ALMA](https://www.almalink.org), el vínculo de la Diócesis de Londres con las iglesias de los dos países. Sri Lanka, Malasia, Singapur, Taiwán, Japón, Corea del Sur, Hong Kong, Macao, Filipinas, Bermudas, Jamaica e Islas Caimán: las listas de las diócesis y los sitios web de las iglesias.',
            'América Central, el Caribe y América del Sur: el [mapa de la Iglesia Episcopal](https://www.episcopalassetmap.org) (Honduras, Haití, República Dominicana, Ecuador, Colombia y Venezuela), [Friends of the Episcopal Church of Cuba](https://www.friendsofeccuba.org), las listas de las diócesis y Overture Maps.',
            'Myanmar, Indonesia, Tailandia, Bangladés, Camboya, Vietnam, Laos, Oriente Medio, Egipto, el Norte de África y Etiopía: las listas de las diócesis, los sitios web de las iglesias, la [Wikipedia](https://en.wikipedia.org), licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es), y Overture Maps.',
            'África, el Pacífico, la India y Pakistán: las listas de las diócesis (entre ellas Kitale, Butere, Thika, Kirinyaga, Bondo y Embu, en Kenia; Kagera, Kondoa y Masasi, en Tanzania; Lagos, Sekondi, Lago Malaui, Polinesia, Kerala Central, Karnataka Central, Faisalabad, Peshawar y Hyderabad), los sitios web de las iglesias, Overture Maps y, en Santa Elena, la [Wikipedia](https://en.wikipedia.org), licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es). En varios de esos países solo una parte de las diócesis publica su lista.',
            'Australia: las listas de las diócesis, el [Anglican Church of Australia Directory](https://www.anglicandirectoryaustralia.com.au) y los sitios web de las iglesias.',
            'Direcciones de Australia: G-NAF © Geoscape Australia, con licencia de la Commonwealth of Australia bajo la [Open Geo-coded National Address File End User Licence Agreement](https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf). De Nueva Zelanda: [Land Information New Zealand](https://www.linz.govt.nz), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).',
            'Condados, regiones y códigos postales del Reino Unido: contiene datos de Ordnance Survey, © Crown copyright and database right 2026, de Royal Mail, © Royal Mail copyright and database right 2026, y de National Statistics, © Crown copyright and database right 2026, licencia [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Parte de los puntos por código postal viene de [postcodes.io](https://postcodes.io).',
            'Estados Unidos, Puerto Rico e Islas Vírgenes: [mapa de la Iglesia Episcopal](https://www.episcopalassetmap.org), las listas de las otras jurisdicciones y de las diócesis, y los sitios web de las iglesias.',
            'Puntos en el mapa de algunas iglesias de Europa, África, Asia, América Latina y Bermudas: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia [ODbL](https://opendatacommons.org/licenses/odbl/).',
            'Ciudades y códigos postales: [GeoNames](https://www.geonames.org), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).',
            'Mapas: [@svg-maps/brazil](https://github.com/VictorCazanave/svg-maps), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), y [Natural Earth](https://www.naturalearthdata.com), de dominio público.',
          ],
          'Hemos seleccionado, completado y corregido estos datos. Quienes los publicaron no responden por este sitio.',
        ],
      },
    ],
  },
  policy: {
    points: [
      'No ponemos una jurisdicción por encima de otra.',
      'Una posición doctrinal nunca sale del nombre de la iglesia: mostramos la fuente o avisamos de que la lectura es nuestra.',
      'Nadie paga por aparecer, ni por aparecer mejor.',
      'No publicamos acusaciones ni la vida personal de nadie.',
    ],
    sections: [
      {
        title: 'Quién entra',
        blocks: [
          'Entran las iglesias que se presentan como anglicanas, o como episcopales de tradición anglicana, formen o no parte de la Comunión Anglicana.',
          'Aparecer aquí no es un juicio sobre la validez de las órdenes, la sucesión de los obispos o la comunión con Canterbury. No aparecer tampoco lo es: puede ser solo una iglesia que aún no hemos encontrado.',
          'Cuando no encontramos la jurisdicción de una iglesia, lo decimos, en vez de suponerla.',
        ],
      },
      {
        title: 'Quién responde por el sitio',
        blocks: [`Caminho Anglicano y el Rev. Douglas Araujo. Escríbenos a ${EMAIL_LINK} o por Instagram, ${INSTAGRAM_LINK}.`],
      },
      {
        title: 'Cómo tratamos las diferencias',
        blocks: [
          'Los anglicanos discrepan entre sí sobre la ordenación, el matrimonio, la liturgia y la autoridad. Procuramos describir cada posición con palabras que la propia iglesia reconozca, sin decir quién tiene razón.',
          'El orden en que aparecen respuestas, filtros, iglesias o jurisdicciones no indica preferencia.',
          'Contamos el origen de una jurisdicción cuando eso ayuda a entenderla, sin tomar partido en separaciones y disputas.',
        ],
      },
      {
        title: 'Cómo funciona el test',
        blocks: [
          'El resultado compara tus respuestas con lo que encontramos sobre cada iglesia y tiene en cuenta la distancia. No mide qué iglesia es mejor, más fiel o más anglicana.',
          'Cuando no encontramos una posición pública, el resultado lo dice, en vez de tratarlo como un desacuerdo.',
          'Es un punto de partida para la conversación y la visita, no un consejo pastoral.',
        ],
      },
      {
        title: 'Qué no publicamos',
        blocks: [
          [
            'acusaciones y procesos contra personas o iglesias;',
            'la vida personal, la familia, la salud o las opiniones políticas de miembros del clero;',
            'datos de miembros y visitantes.',
          ],
          'Del clero solo mostramos el nombre y la función, tal como los publica la iglesia.',
        ],
      },
      {
        title: 'Independencia',
        blocks: [
          'Las iglesias, diócesis y jurisdicciones no pagan por aparecer, por subir en la lista ni por cambiar una descripción.',
          '[Ordo](https://www.oficio.app/es), la aplicación de oración que damos a conocer aquí, es del mismo proyecto.',
        ],
      },
      {
        title: 'Cuando nos equivocamos',
        blocks: [
          'Lo corregimos. Cualquier persona puede avisar, y la iglesia o jurisdicción mencionada puede enviar su propia descripción. El camino está en [Correcciones y retiradas](corrections).',
        ],
      },
    ],
  },
  corrections: {
    points: [
      'Cualquier persona puede pedirla, sin registrarse y sin costo.',
      'Comprobamos la fuente antes de cambiar la página.',
      'La iglesia puede corregir, completar o pedir que la retiremos.',
    ],
    sections: [
      {
        title: 'La forma más rápida',
        blocks: [
          'En la página de cada iglesia y jurisdicción hay botones de “¿Hay un error?”. Dices qué es lo correcto y cómo lo sabes, sin registrarte. Para cualquier otra petición, usa el formulario de esta página.',
        ],
      },
      {
        title: 'Qué ayuda',
        blocks: [
          [
            'el nombre de la iglesia y la ciudad, o el enlace de la página;',
            'cuál es la información correcta;',
            'un enlace o documento público que lo muestre;',
            'tu correo, si quieres respuesta.',
          ],
        ],
      },
      {
        title: 'Si hablas en nombre de la iglesia o jurisdicción',
        blocks: [
          'Dinos tu función y deja un contacto oficial, para que podamos confirmarlo. Puedes corregir los datos, enviar una descripción con tus palabras, cambiar el logo o pedir que retiremos la página.',
          'En una cuestión de posición, como la ordenación o el matrimonio, la declaración pública de la propia iglesia vale más que nuestra lectura.',
        ],
      },
      {
        title: 'Si es sobre ti',
        blocks: [
          'Si tu nombre o tu contacto aparece aquí, puedes pedir que lo corrijamos o lo quitemos. Ese derecho está en la ley brasileña de protección de datos (LGPD) y en leyes parecidas de otros países, como el Reglamento General de Protección de Datos (RGPD) en Europa. Elige “Quitar un dato personal” en el formulario.',
        ],
      },
      {
        title: 'Qué pasa después',
        blocks: [
          'La petición llega a nuestro equipo. Comprobamos la fuente, cambiamos la página si corresponde y, si dejaste un correo, lo usamos solo para responderte.',
          'Si las fuentes no coinciden entre sí, la de la propia iglesia va primero.',
        ],
      },
      {
        title: '¿Prefieres escribirnos directamente?',
        blocks: [`Escribe a ${EMAIL_LINK} o manda un mensaje por Instagram, ${INSTAGRAM_LINK}.`],
      },
    ],
  },
  terms: {
    points: [
      'El sitio es gratuito e informativo, sin garantía de que todo sea correcto.',
      'No hay cuenta ni contraseña. Lo que guardas se queda en tu dispositivo.',
      'Usamos estadísticas de visitas de Google y de Vercel.',
      'Puedes pedir ver, corregir o borrar tus datos.',
    ],
    sections: [
      {
        title: 'Qué es este sitio',
        blocks: [
          'Un directorio gratuito para ayudar a encontrar iglesias anglicanas. Al usarlo, aceptas estos términos.',
          'La información es general y puede tener errores, como explicamos en [Sobre los datos](data). Confírmala con la iglesia antes de viajar, donar o tomar cualquier decisión basada en ella.',
        ],
      },
      {
        title: 'Responsabilidad',
        blocks: [
          'El sitio se ofrece tal como está, sin garantía de que la información esté completa, sea correcta o esté al día, ni de que el sitio esté siempre disponible. Dentro de los límites de la ley, no respondemos por los daños que eso cause.',
          'No representamos a las iglesias de la lista ni respondemos por lo que enseñan, publican o hacen. Los enlaces llevan a sitios de terceros, con sus propias reglas.',
        ],
      },
      {
        title: 'Lo que envías',
        blocks: [
          'Los datos de un registro o de una corrección pueden publicarse después de comprobarlos. Tu correo no aparece en el sitio.',
          'Envía solo lo que sea verdadero y público. No mandes datos personales de otras personas.',
        ],
      },
      {
        title: 'Lo que queda en tu dispositivo',
        blocks: [
          'Esto se guarda solo en tu navegador. Para borrarlo, elimina los datos del sitio en su configuración.',
          [
            'las iglesias guardadas;',
            'las respuestas del test;',
            'las búsquedas recientes, y el país y el idioma elegidos;',
            'el borrador de un registro;',
            'los avisos y las confirmaciones que ya has hecho.',
          ],
          '“Cerca de mí” solo usa la ubicación con tu permiso, y la distancia se calcula en el propio dispositivo.',
        ],
      },
      {
        title: 'Lo que nos llega',
        blocks: [
          [
            'Estadísticas: Google Analytics y Vercel Analytics registran las páginas visitadas, los clics en las invitaciones de Ordo, el tipo de dispositivo y la región aproximada. La dirección de una búsqueda incluye la ciudad y los filtros elegidos; en “Cerca de mí”, incluye un punto redondeado a cerca de 1 km.',
            'Registros, avisos y peticiones: guardamos lo que escribiste y, si lo dejaste, tu correo, para comprobarlo y responderte.',
            'Confirmaciones: el botón “Está todo bien” registra en las estadísticas qué iglesia se confirmó.',
            'Acceso: como en cualquier sitio, el servidor recibe la dirección IP. También sirve para frenar envíos de robots y, en la entrada del sitio, para abrir la búsqueda en el país de la conexión. El país y el idioma que elijas quedan en cookies nuestras, para que el sitio se abra así la próxima vez.',
          ],
          'Google Analytics usa cookies. Puedes bloquearlas en el navegador, y el sitio sigue funcionando.',
        ],
      },
      {
        title: 'Quién recibe esos datos',
        blocks: [
          'Los servicios de los que depende el sitio reciben una parte, y pueden estar fuera de tu país: Vercel (alojamiento y estadísticas), Supabase (base de datos), Google (estadísticas y letras del sitio), OpenFreeMap (las calles del mapa, cuando lo acercas: recibe la dirección IP y la zona mostrada) y Telegram (aviso al equipo sobre registros y peticiones).',
          'No vendemos datos.',
        ],
      },
      {
        title: 'Tus derechos',
        blocks: [
          `Puedes preguntar qué datos tuyos tenemos y pedir que los corrijamos o borremos, como prevén la ley brasileña de protección de datos (LGPD) y leyes parecidas de otros países, como el RGPD en Europa. Usa el formulario de [Correcciones y retiradas](corrections) o escribe a ${EMAIL_LINK}.`,
        ],
      },
      {
        title: 'Quién es el responsable',
        blocks: [
          `Caminho Anglicano, un proyecto hecho en Brasil, y el Rev. Douglas Araujo. El contacto para cualquier asunto, también para tus datos, es ${EMAIL_LINK} o el Instagram ${INSTAGRAM_LINK}.`,
          'Se aplica la ley brasileña, sin quitarte los derechos que te garantiza la ley de tu país.',
          'Estos textos pueden cambiar. La fecha al principio de la página muestra el último cambio.',
        ],
      },
    ],
  },
}
