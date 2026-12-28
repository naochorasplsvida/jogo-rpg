import Phaser from 'phaser';

const INTERVALO = 500;

// Conta as imagens que o jogo desenhou de verdade em cada meio segundo. Só mede, não limita.
// Com o jogo parado atrás do menu, conta as imagens da página, para o número não ficar congelado.
export function medirFps(jogo, mostrar) {
  let inicio = performance.now();
  let imagens = 0;
  const zerar = () => {
    inicio = performance.now();
    imagens = 0;
  };
  const contar = () => {
    imagens++;
    const passou = performance.now() - inicio;
    if (passou < INTERVALO) return;
    mostrar(Math.round((imagens * 1000) / passou));
    zerar();
  };
  jogo.events.on(Phaser.Core.Events.POST_RENDER, contar);
  // Com a aba escondida nada é desenhado; esse tempo não entra na conta.
  jogo.events.on(Phaser.Core.Events.RESUME, zerar);

  let contandoPagina = false;
  const contarPagina = () => {
    contandoPagina = jogo.isPaused;
    if (!contandoPagina) return;
    contar();
    requestAnimationFrame(contarPagina);
  };
  jogo.events.on(Phaser.Core.Events.PAUSE, () => {
    if (contandoPagina) return;
    contandoPagina = true;
    requestAnimationFrame(contarPagina);
  });
}
