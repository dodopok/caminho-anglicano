/** Estado da moldura: a busca em tela cheia esconde o cabeçalho e as abas. */
export const useDirectoryFrame = () => ({ fullscreen: useState('directory-fullscreen', () => false) })
