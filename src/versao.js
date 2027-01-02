// Aviso de versão nova. O jogo aberto em segundo plano continua na versão de quando foi aberto; aqui ele
// pergunta ao site qual é a atual e mostra o aviso nos painéis, nunca durante a luta nem atualizando sozinho.
const ENTRE_CONFERENCIAS = 60_000;
const SILENCIO = 6 * 60 * 60_000; // depois de tocar em "Depois", mesmo que saiam outras versões
const PARADO = 20_000; // para atualizar: tempo sem chegar nada até desistir e devolver a partida
const LIMITE = 60_000; // e o máximo de tudo, mesmo chegando aos poucos
const CANCELAR = 5000; // só aparece se demorar
const RESPIRO = 500; // os botões mudam de lugar ao parar: um toque duplo não pode apertar outro
const HA_NOVA = 'Há uma versão nova do jogo.';

const daPagina = document.querySelector('meta[name="versao"]'); // posta na página por vite.config.js

// A página que está no site, ou null se não deu para saber. `no-cache` confere com o site em vez de usar
// a cópia guardada, e deixa guardada a página nova.
async function buscarPagina(signal) {
  try {
    const resposta = await fetch(window.location.pathname, { cache: 'no-cache', signal });
    if (!resposta.ok) return null;
    const html = await resposta.text();
    const versao = html.match(/<meta name="versao" content="(\w+)"/)?.[1];
    return versao ? { html, versao } : null;
  } catch {
    return null; // sem internet, ou demorou demais
  }
}

// Baixa o jogo da página nova, que fica guardado no navegador: a troca de página não depende mais da internet.
async function baixarJogo(html, signal, aoChegar) {
  try {
    const arquivos = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(([, endereco]) => endereco);
    await Promise.all(arquivos.map(async (endereco) => {
      const resposta = await fetch(endereco, { signal });
      if (!resposta.ok) throw new Error(endereco);
      const leitor = resposta.body.getReader();
      while (!(await leitor.read()).done) aoChegar();
    }));
    return true;
  } catch {
    return false;
  }
}

export function criarAvisoDeVersao() {
  const el = (id) => document.getElementById(id);
  if (!daPagina) return;
  const atual = daPagina.content;
  el('versao').textContent = [`Versão ${atual}`, daPagina.dataset.dia].filter(Boolean).join('\n');

  const aviso = el('versao-nova');
  const texto = el('texto-versao');
  let ultima = -Infinity;
  let calado = -Infinity;
  async function conferir() {
    const agora = Date.now();
    if (document.hidden || !aviso.hidden || agora - ultima < ENTRE_CONFERENCIAS || agora - calado < SILENCIO) return;
    ultima = agora;
    const nova = await buscarPagina();
    if (!nova || nova.versao === atual) return;
    texto.textContent = HA_NOVA;
    aviso.hidden = false;
  }
  el('depois').addEventListener('click', () => {
    calado = Date.now();
    aviso.hidden = true;
    el('botao-painel').focus();
  });

  // Enquanto atualiza, o painel fica travado: continuar a partida agora seria perdê-la no meio da luta.
  const travar = (sim) => {
    el('painel').querySelector('.caixa').inert = sim;
    el('atualizar').disabled = el('depois').disabled = sim;
    mostrarCancelar(false);
  };
  // Toma o lugar do "Depois", para a faixa não mudar de tamanho.
  const mostrarCancelar = (sim) => {
    el('depois').hidden = sim;
    el('cancelar-atualizacao').hidden = !sim;
  };
  let cancelar = () => {};
  el('cancelar-atualizacao').addEventListener('click', () => cancelar());
  el('atualizar').addEventListener('click', async () => {
    travar(true);
    texto.textContent = 'Atualizando…';
    aviso.classList.add('atualizando');
    const busca = new AbortController();
    const desistir = (motivo) => {
      if (busca.signal.aborted) return;
      clearTimeout(parado);
      clearTimeout(limite);
      clearTimeout(demora);
      busca.abort();
      window.stop(); // se a página nova ainda estava vindo, não interrompe mais a partida
      texto.textContent = motivo;
      aviso.classList.remove('atualizando');
      mostrarCancelar(false);
      setTimeout(() => {
        travar(false);
        el('botao-painel').focus();
      }, RESPIRO);
    };
    const falhar = () => desistir('Não deu para atualizar. Verifique a internet.');
    cancelar = () => desistir(HA_NOVA); // a partida continua parada na pausa, de onde estava
    const limite = setTimeout(falhar, LIMITE);
    const demora = setTimeout(() => mostrarCancelar(true), CANCELAR);
    let parado = 0;
    const chegou = () => {
      clearTimeout(parado);
      if (!busca.signal.aborted) parado = setTimeout(falhar, PARADO);
    };
    chegou();
    const nova = await buscarPagina(busca.signal);
    chegou();
    // O site pode levar uns minutos para entregar a versão nova a todos: recarregar agora perderia a partida à toa.
    if (nova?.versao === atual) desistir('A versão nova ainda não chegou. Tente daqui a pouco.');
    else if (!nova || !await baixarJogo(nova.html, busca.signal, chegou)) falhar();
    if (busca.signal.aborted) return;
    chegou();
    // `reload` conferiria a página com o site outra vez; assim vale a que acabou de ser guardada.
    window.location.replace(window.location.pathname);
  });

  document.addEventListener('visibilitychange', conferir);
  // Quem joga muito tempo sem sair da tela também fica sabendo, ao pausar ou no fim da partida.
  new MutationObserver(() => { if (!el('painel').hidden) conferir(); }).observe(el('painel'), { attributeFilter: ['hidden'] });
  conferir();
}
