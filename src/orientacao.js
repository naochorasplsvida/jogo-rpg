// Trava a tela em pé ou deitada, se a pessoa escolher. Os navegadores só deixam travar em tela cheia, e a
// tela cheia só abre no toque de um botão: por isso acontece em Jogar e, se ela foi fechada, em Continuar.
const TRAVAS = { vertical: 'portrait', horizontal: 'landscape' };

// No computador e no iPhone não funciona, e a opção nem aparece.
export const podeTravar = () => Boolean(
  window.screen.orientation?.lock && document.fullscreenEnabled && window.matchMedia('(pointer: coarse)').matches,
);

// `aoSair` é chamada quando a pessoa sai da tela cheia que o jogo abriu: a trava acaba junto.
export function criarOrientacao(configuracoes, avisar, aoSair) {
  let telaCheiaNossa = false;
  const soltar = () => {
    if (!telaCheiaNossa) return;
    telaCheiaNossa = false;
    window.screen.orientation.unlock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  configuracoes.aoMudar((nome, valor) => { if (nome === 'orientacao' && valor === 'sistema') soltar(); });

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement || !telaCheiaNossa) return;
    telaCheiaNossa = false;
    aoSair();
  });

  return {
    // Chamar direto do toque, sem esperar nada antes.
    async aplicar() {
      const trava = TRAVAS[configuracoes.valores.orientacao];
      if (!trava || !podeTravar()) return;
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
          telaCheiaNossa = true;
        }
        await window.screen.orientation.lock(trava);
      } catch (erro) {
        if (erro.name === 'AbortError') return; // outro toque já pediu de novo
        soltar();
        avisar('Este navegador não deixou travar a tela.');
      }
    },
  };
}
