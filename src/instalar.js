// O jogo como aplicativo: ícone na tela inicial do celular ou na área de trabalho do PC, sem a barra do navegador.
// Nada fica guardado para jogar sem internet: cada vez que abre, ele vem do site, e por isso nunca fica em uma
// versão antiga.
const naJanelaPropria = () => window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  || window.navigator.standalone === true; // iPhone

// Onde o navegador ainda não oferece a instalação, o botão ensina o caminho pelo menu dele.
function caminho() {
  const { userAgent, maxTouchPoints } = window.navigator;
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    return 'No botão Compartilhar do navegador, toque em "Adicionar à Tela de Início".';
  }
  if (/Android/.test(userAgent)) return 'No menu do navegador (⋮), toque em "Adicionar à tela inicial" ou "Instalar".';
  return 'No Chrome ou no Edge, abra o menu do navegador e procure "Instalar Skyflags RPG".';
}

export function criarInstalacao(botao, texto) {
  let pedido = null; // o Chrome só o entrega depois de um toque e uns 30 segundos na página
  // Dentro de outra página, como na prévia, não há o que instalar.
  botao.hidden = naJanelaPropria() || window.top !== window;
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault(); // sem a faixa do navegador por cima do jogo
    pedido = evento;
  });
  window.addEventListener('appinstalled', () => { botao.hidden = true; });
  botao.addEventListener('click', () => {
    if (!pedido) {
      texto.textContent = caminho();
      return;
    }
    pedido.prompt();
    pedido = null; // cada pedido só vale uma vez
  });
}

// No aplicativo, o botão voltar do Android fecharia o jogo no meio da partida. Com uma página a mais no
// histórico, o primeiro toque chama `aoVoltar`, e só o seguinte sai.
export function segurarVoltar(aoVoltar) {
  if (!naJanelaPropria()) return () => {};
  window.addEventListener('popstate', aoVoltar);
  return () => { if (window.history.state !== 'partida') window.history.pushState('partida', ''); };
}
