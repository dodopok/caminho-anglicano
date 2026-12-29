/** Estado da moldura, que fica parada enquanto as telas trocam. */
export const useDirectoryFrame = () => ({
  /** A busca em tela cheia esconde o cabeçalho e as abas. */
  fullscreen: useState('directory-fullscreen', () => false),
  /** Endereço que a pessoa acabou de pedir: a aba dele acende no toque, antes de a tela chegar. */
  heading: useState<string | null>('directory-heading', () => null),
  /** O próximo passo faz o quadro do quiz crescer até a tela inteira. */
  morph: useState('directory-morph', () => false),
})
