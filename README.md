# Skyflags RPG

RPG medieval 2D em tempo real, no navegador, para PC e celular. Esta é a primeira versão jogável: um mapa, um herói e goblins que perseguem e atacam.

**Jogar:** https://naochorasplsvida.github.io/Skyflags-RPG/

## Instalar como aplicativo

O botão **Instalar o jogo**, na tela inicial, cria um ícone na tela inicial do celular ou na área de trabalho do PC. O jogo abre em uma janela própria, sem a barra do navegador. Se o navegador ainda não oferecer a instalação, o botão ensina o caminho pelo menu dele. O jogo instalado precisa de internet e vem sempre do site.

Se sair uma versão nova com o jogo aberto, um aviso aparece na tela inicial, na pausa e no fim da partida, com **Atualizar** e **Depois**. Ele nunca atualiza sozinho, porque atualizar recomeça a partida. O número da versão fica em Configurações.

## Como jogar

Derrote todos os goblins sem deixar a sua vida chegar a zero. Quando aparecer um **!** sobre o goblin, ele vai golpear: recue. Se você sumir por 2 segundos ou se afastar 12 quadrados, ele mostra um **?**, vai até onde o viu, segue mais um pouco na direção em que você ia e depois passeia: os 7 primeiros perto de onde nasceram, os outros pelo mapa todo. Quem vê você também chama os goblins desocupados a até 7 quadrados. Alguns têm escudo, que defende um golpe e só volta a defender depois de 0,8 segundo. Durante o **!**, o goblin pode defender, continuar o ataque ou errar a defesa. Quem ataca sem parar o deixa em guarda, defendendo tudo até o escudo quebrar, e leva contra-golpes: o **!** laranja é curto demais para desviar, então pare de atacar um pouco. Pelas costas ele não consegue defender, nem se acabou de se virar. O herói não passa por dentro dos goblins: dê a volta e, se um grupo fechar o caminho, derrube um para sair. Depois da vitória, dá para continuar jogando contra goblins novos, até 10 ao mesmo tempo.

| | PC | Celular |
|---|---|---|
| Andar | WASD ou setas | Arraste o dedo no lado esquerdo da tela |
| Atacar | Clique esquerdo do mouse (pode segurar) | Botão Atacar (pode segurar) |
| Trocar entre duas armas equipadas | Q | Botão redondo acima do Atacar |
| Abrir o baú da Dungeon, de perto | E | Toque nele |
| Pausar e abrir as configurações | Esc ou botão no canto | Botão no canto direito |
| Abrir o menu do personagem (status e inventário) | I ou botão ao lado da pausa | Botão com o rosto do herói |

No PC, o golpe sai na direção do cursor. No celular, o herói se vira para o goblin mais perto, até 4 quadrados, e só golpeia se a espada alcançar; se não, aparece "Muito longe". Sem nenhum por perto, o golpe sai na direção em que ele andou por último. A espada alcança 1,75 quadrado (28 px).

A espada, o capacete, o escudo e o anel já começam equipados. Sem o capacete, aparece o cabelo do herói. Sem arma na mão, vale a da 2ª arma; sem nenhuma, o herói luta com socos, uma mão de cada vez: dano 16 mais os pontos em Força, com o mesmo alcance e a mesma espera da espada.

**Arco:** está no baú da Dungeon, em um dos três espaços; os outros estão vazios. Segure um espaço para ver o que há nele e toque de novo para pegar. A partida não para enquanto isso, e o menu do baú some se você se afastar 2 quadrados. O ponto sobre o baú é amarelo se ele nunca foi aberto, branco se ainda há item e some quando não sobra nada. Uma bolinha amarela no botão do personagem avisa do item novo.

Com o arco em uso, segure o ataque para puxar e solte para atirar. Mais força (até 1 segundo) dá mais dano, alcance e precisão, mas deixa o herói até 50% mais lento. Parado, a mira fica mais firme, e a barra de força ganha pontas azuis. No PC, a flecha vai para o cursor; no celular, para o goblin mais perto, até 7 quadrados. Com menos de metade da força, a flecha não interrompe o goblin. As flechas causam 30% a mais de dano em escudos e, com quase toda a força, quando acertam o corpo, podem fazer o goblin sangrar por 3 segundos: uma gota aparece ao lado da barra de vida dele. As flechas não acabam. O bônus de uma arma só vale enquanto ela está em uso.

**Itens:** a descrição mostra o efeito na partida: espada, Dano +10 em relação aos socos; escudo, Vida +9; capacete, Vida +6; anel, Crítico +6%. A Sorte conta até 22 pontos, somando os itens: perto disso, o anel soma menos, e a guia Status mostra o valor certo.

Na guia Status, **Resetar Status** volta os quatro status ao início (nível, XP e itens ficam). Dá para manter os pontos já usados, que não curam ao ser gastos de novo, ou perdê-los, com mais uma confirmação.

Para testes, Configurações > Desenvolvimento tem o **herói invisível** (os goblins não o percebem; atingidos, ficam confusos e saem do local, e derrotá-los não dá XP) e a **visão dos goblins** (alcance, o que cada um faz e quem ele avisa).

Goblins com faca ou adaga a arremessam em quem só corre, ou corre atacando. O **!** avisa: desvie para o lado, ou acerte o goblin para cancelar. Depois ele vai buscar a arma ou a abandona e luta com socos. O tempo até o próximo arremesso, de qualquer goblin, é sorteado de 5 a 40 segundos. Com o escudo pela metade ou menos, pode arremessá-lo também: tira 10 de vida e não atordoa.

Trocar de aplicativo, de aba ou de janela pausa a partida.

## Como abrir no seu computador

Precisa do [Node.js](https://nodejs.org) 22.12 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço "Local" que aparecer. Para jogar no celular, conecte-o ao mesmo Wi-Fi e abra o endereço "Network".

`npm run build` gera a versão para publicar, na pasta `dist`.

## Publicação

Toda mudança aceita na `main` roda os testes de regras, gera o jogo e o publica no GitHub Pages (`.github/workflows/publicar.yml`). O andamento aparece na aba Actions.

## Onde mudar as coisas

- `src/regras/mapa.js`: o mapa, desenhado em texto.
- `src/regras/combate.js`: vida, dano, velocidade, tempos, escudo e o contra-golpe.
- `src/regras/arco.js`: carga, dano, alcance, desvio, lentidão, espera, perfuração e sangramento do arco, e o voo da flecha.
- `src/orientacao.js`: trava a tela na vertical ou na horizontal, em tela cheia, conforme Configurações > Gráficos (só em celulares e tablets que permitem).
- `src/regras/busca.js`: o goblin sem o herói à vista: quanto tempo se lembra dele, até onde procura, como passeia e como avisa os outros.
- `src/regras/arremesso.js`: o goblin que arremessa a faca ou a adaga em quem foge: quando, aviso, voo, chance de ir buscar e quanto a arma fica no chão.
- `src/regras/nascimento.js`: goblins que aparecem depois da vitória: de quanto em quanto tempo, com quais armas e escudos, quantos e onde. As chances e o tempo também mudam em Configurações > Desenvolvimento.
- `src/regras/mutacoes.js`: mutações dos goblins: o que cada uma muda, sorteio e XP a mais. As chances ficam em `nascimento.js`.
- `src/regras/progresso.js`: XP por goblin, custo de cada nível, cura ao subir e quando o coração piora.
- `src/regras/atributos.js`: pontos por nível e quanto cada status muda dano, vida, velocidade e crítico.
- `src/regras/itens.js`: itens, bônus, espaços de equipamento, mochila e qual das duas armas está em uso.
- `src/regras/avisos.js`: altura da barra de vida e do "!" sobre os goblins.
- `src/regras/bau.js`: a que distância o ponto amarelo do baú aparece e some, de quão perto ele abre, quais itens guarda e quanto tempo leva para desvendar. O lugar do baú é a letra `B` em `mapa.js`.
- `src/regras/visao.js`: quem deixa paredes e árvores transparentes, e quantos blocos.
- `src/regras/passos.js`: ritmo da animação de andar.
- `src/regras/direcao.js`: qual desenho do herói vale para cada uma das 8 direções.
- `src/regras/movimento.js`: tamanho do tronco para a colisão e como se contorna um.
- `src/ambiente.js`: água, peixe e vento.
- `arte/goblin/`: goblin comum em 32 px, feito no Aseprite. Está guardado: o jogo usa o goblin antigo até `USAR_GOBLIN_32` virar `true` em `src/arte.js`. Ao editar um `.aseprite`, exporte de novo.
- `src/arte.js`: desenhos provisórios, feitos em código e reunidos em uma só textura, para o celular desenhar mais rápido.
- `src/cenas/CenaDirecional.js`: desenho do direcional do celular.
- `src/fps.js`: medição do FPS mostrado na tela.
- `src/diagnostico.js`: painel temporário para medir quedas de FPS, desligado por padrão em Configurações > Desenvolvimento.
- `src/vista.js`: deixa de desenhar o cenário que está fora da tela.
- `src/configuracoes.js`: opções da tela de configurações e tamanho dos controles do celular, guardados no navegador.
- `src/entrada.js`: teclado, mouse e toque.
- `src/interface.js`, `src/estilo.css` e `index.html`: barra de vida, painéis e textos.
- `src/cenas/CenaJogo.js`: junta tudo com a [Phaser](https://phaser.io) 4.

## Testes

```bash
npm test                          # regras, sem navegador
npx playwright install chromium   # só na primeira vez
npm run test:e2e                  # joga de verdade, em tela de PC e de celular
```
