const FOLGA = 8; // cobre o balanço das copas e o tremor da câmera

// O Phaser prepara todos os objetos a cada imagem, até os que estão longe da tela. Para objetos
// que não saem do lugar, basta comparar a posição com a parte do mapa que a câmera mostra.
export function desenharSoNaVista(objeto) {
  const { left, right, top, bottom } = objeto.getBounds();
  const visivel = objeto.willRender;
  objeto.willRender = (camera) => {
    const vista = camera.worldView;
    return right + FOLGA > vista.left && left - FOLGA < vista.right
      && bottom + FOLGA > vista.top && top - FOLGA < vista.bottom
      && visivel.call(objeto, camera);
  };
  return objeto;
}
