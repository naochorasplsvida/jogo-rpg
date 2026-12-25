import Phaser from 'phaser';

const INTERVALO = 500;

// Conta as imagens que o jogo desenhou de verdade em cada meio segundo. Só mede, não limita.
export function medirFps(jogo, mostrar) {
  let inicio = performance.now();
  let imagens = 0;
  const zerar = () => {
    inicio = performance.now();
    imagens = 0;
  };
  jogo.events.on(Phaser.Core.Events.POST_RENDER, () => {
    imagens++;
    const passou = performance.now() - inicio;
    if (passou < INTERVALO) return;
    mostrar(Math.round((imagens * 1000) / passou));
    zerar();
  });
  // Com a aba escondida nada é desenhado; esse tempo não entra na conta.
  jogo.events.on(Phaser.Core.Events.VISIBLE, zerar);
}
