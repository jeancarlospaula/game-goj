# ✝ Servos

*Jornada de oração em comunidade:* “Ide e anunciai” (Mc 16,15). *Apóstolo* quer dizer **enviado**.

Jogo multiplayer em pixel art (no estilo Gather) para o grupo de oração.
O cenário tem a **Igreja Matriz**, o **Salão Paroquial** e o **Centro de Pastoral**.

**Cada dia é uma fase.** Para avançar, **uma parte do grupo** precisa cumprir a missão do dia (a escada abaixo):

1. **Lectio Divina** no ambão da Matriz, com o Evangelho da liturgia do dia (buscado automaticamente), em 4 passos: Lectio, Meditatio, Oratio e Contemplatio.
2. **Santo Terço** diante da imagem de Nossa Senhora, no Centro de Pastoral, conta por conta, com os mistérios do dia.
3. **Quiz das leituras**, na lousa do Salão Paroquial: 5 perguntas sobre as leituras do dia (as mesmas para todo o grupo).

Quando o número necessário de irmãos completa, a fase é concluída, todo mundo vê a comemoração e nascem flores no jardim
da Matriz. Quem cumpre depois, no mesmo dia, também ganha o bônus. Se não chegar ao número, o grupo repete a fase no dia seguinte.

**Escada das fases** (`ESCADA_FASES` em `public/js/city.js`): até a 3ª fase, 60% do grupo; da 4ª à 7ª, 70%; da 8ª à 12ª, 80%;
da 13ª em diante, 90% (arredondando para cima). Com 5 irmãos ou mais, nunca exige todos: no máximo todos menos 1.
O grupo do dia são os membros ativos, sem quem está descansando e sem quem não entra há 48h (`DIAS_SUMIDO`), que volta
a contar assim que entrar de novo. Se **todos** cumprirem, é **dia perfeito** 🌼: o bônus da fase dobra para quem cumpriu.

## Tijolos: sozinho se ganha pouco, em comunidade se ganha muito

| Como | Tijolos |
|---|---|
| Lectio Divina / Terço (1ª vez no dia) | +2 / +2 |
| Quiz com 4 ou mais acertos | +1 |
| Fase concluída | +1 por irmão necessário na fase, para cada um que cumpriu (×2 no dia perfeito); ×1,5 com 3 dias seguidos, ×2 com 7 (×2 na festa do padroeiro) |
| Missa inteira respondendo às aclamações (1 por dia) | +3 (×2 no domingo), +1 por irmão na mesma missa (até +3), +1 pela comunhão espiritual |
| 💛 Lembrar um irmão que ainda não rezou (2 por dia) | +2 se ele cumprir a missão naquele dia |
| 🙏 Rezar por uma intenção do Livro de Intenções (até 5 por dia) | +1 |
| ✉️ Convidar alguém (código ou link) | +15 para os dois quando o convidado completar 3 dias |
| Novena de Natal (15–23/12) / Via Sacra (sextas da Quaresma) | +2 |
| Meta coletiva do mês cumprida | +10 para cada membro ativo |
| Parabéns no aniversário | +1 para o aniversariante por felicitação (até 10) |

Os valores ficam em `public/js/city.js`.

## A cidade que não acaba

- **80 lotes** no Bairro da Paróquia. As 4 primeiras ruas abrem com fases (0, 3, 7 e 12); da 5ª em diante, a cidade cresce
  para o sul quando 75% das ruas de cima estão construídas.
- **15 construções**, da casa ao Santuário. As maiores exigem fases e um número mínimo de membros ativos (convide gente!).
- **Casa:** o dono paga no máximo metade; o resto vem da ajuda dos irmãos. **Mutirão:** em obras comunitárias, a partir
  de 3 pessoas diferentes cada tijolo vale 2.
- **Loja:** acessórios para o personagem (terço, boné, véu, chapéu, coroa de flores) e decorações para a casa.
- **Entrar nas construções:** casas, padaria, catequese, biblioteca, casa de acolhida, Pastoral da Saúde, torre, capela e
  santuário têm interior (as construções ao ar livre, não). Dentro, cada um só vê quem está no mesmo lugar.
- **Mobília da casa:** a casa nasce vazia. Cama (15), cozinha (20), mesa com cadeiras (15), sofá (15), estante (10),
  oratório (12), crucifixo (8), tapete (8) e plantas (6) são comprados com tijolos pela placa de dentro da casa; os irmãos
  podem dar móveis de presente.

## Lectio com outra passagem

A Lectio usa o Evangelho do dia, mas quem quiser pode tocar em **📖 Rezar com outra passagem** e digitar a referência
(ex.: *Lc 15,11-32*). A pessoa lê na própria Bíblia (o jogo não mostra o texto: as traduções católicas têm direitos autorais),
segue os quatro passos e a missão conta igual. No Mural, a palavra aparece com a referência. O Quiz continua sobre as
leituras do dia, para todos, e tem o botão **📖 Ler as leituras do dia** para ler antes de responder.

## Confessionário

Na parede da direita da Matriz. É um momento de **preparação**: exame de consciência (com Deus, com o próximo, consigo mesmo),
um espaço para escrever só para si (não é enviado nem salvo) e o ato de contrição. Vale +1 🧱, uma vez por dia, e ninguém
mais fica sabendo quem passou por lá. O jogo lembra que o sacramento é celebrado pessoalmente, com um padre.

## Lazer no bairro

- **🎣 Lago da Pesca** (obra comunitária): chegue perto e toque em *Pescar*. Lance o anzol, espere a boia afundar (o **!**) e puxe
  na hora. Peixes para o álbum (lambari, tilápia, tucunaré, pintado e o raro **peixe dourado**, que vale +1 🧱), 8 lançamentos
  por dia, e a **pesca milagrosa**: quando o grupo junto pesca 153 peixes no mês (Jo 21,11), todos ganham +5 🧱.
- **🎡 Roda Gigante** (obra comunitária): uma volta de 40 s; lá no alto a câmera se afasta e mostra a cidade inteira.
  Cabem duas pessoas por cabine (quem entra até 12 s depois de alguém sozinho vai junto) e quem divide a cabine conversa por voz.
  Quem pesca no mesmo lago também pode conversar por voz.

## Comunidade e caminho pessoal

- **Dia de descanso:** 2 por mês; nesse dia a fase não depende da pessoa e a sequência do grupo não quebra.
- **Livro de Intenções** (Centro de Pastoral), **lembretes** no Quadro das Fases, **aniversários** com parabéns,
  **festa do padroeiro** (a coordenação configura no Quadro) com bandeirinhas e barracas na praça.
- **Meta do mês** coletiva, que muda a cada mês (terços, Lectio, missas ou obras).
- **Resumo da semana** pronto para compartilhar no WhatsApp, com o link de convite.
- **👤 Meu caminho:** títulos (Peregrino → Discípulo → Servo → Missionário → Apóstolo), 13 medalhas, Álbum com a festa ou
  o santo de cada dia rezado, código de convite, loja e ajustes.

## Ano litúrgico

A cidade acompanha o calendário da Igreja (calculado para qualquer ano, em `public/js/calendario.js`): coroa do Advento
com as velas da semana, Novena de Natal montando o presépio peça por peça (quando metade do grupo reza), Natal com luzes,
Reis Magos na Epifania, véu roxo na Quaresma e Via Sacra às sextas, círio e jardim florido na Páscoa, Mês de Maria,
Mês da Bíblia e Mês das Missões.

## Missa na Igreja Matriz

Às **6h, 8h, 10h, 12h, 14h, 16h, 18h, 20h e 22h** acontece uma missa encenada (cerca de 26 minutos), igual para
todos os jogadores ao mesmo tempo. Cinco minutos antes, o padre, o diácono, dois acólitos e dois coroinhas saem do
Centro de Pastoral e formam a procissão na porta da igreja. A celebração segue o rito: procissão de entrada (turíbulo,
cruz processional, velas e Evangeliário), saudação, ato penitencial, Glória, oração do dia, leituras e salmo do dia no
ambão, Evangelho proclamado pelo diácono, homilia, Creio, preces, ofertório, oração eucarística com a elevação da hóstia e
do cálice, Pai Nosso, paz, Cordeiro de Deus, comunhão, bênção e procissão de saída.

- As vestes ficam na **cor litúrgica do dia**, e as leituras, o salmo e as orações vêm da liturgia do dia.
- Uma faixa no topo da tela mostra em que parte da missa estamos; há avisos 5 minutos antes e no início.
- Na comunhão, chegue perto do padre ou do diácono para fazer a **comunhão espiritual**.
- O roteiro completo está em `public/js/missa.js` (horários em `MISSA_HORAS`).
- Para assistir fora do horário: `?hora=9.95` (começa às 9h57 e o tempo corre), `&vel=20` para acelerar, `&vel=0` para congelar.

## Dia e noite

A cidade segue o horário do grupo (fuso `GAME_TZ`, padrão `America/Sao_Paulo`): **noite das 18h às 6h**, com
entardecer alaranjado a partir das 16h30 e amanhecer dourado depois das 6h. À noite acendem os postes, as velas, os
vitrais, as luzes de dentro da igreja, do salão e do centro de pastoral e as janelas das construções do bairro; cada
personagem leva uma pequena lanterna, e aparecem vaga-lumes na praça. O relógio fica no canto superior direito.

Para ver como fica em outro horário sem esperar, abra o jogo com `?hora=20` (ou `?hora=6.25` para 6h15).

## Como rodar

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo.

```bash
npm install
npm start
```

Abra http://localhost:3000. Quem estiver na **mesma rede Wi-Fi** pode entrar pelo IP do computador (ex.: `http://192.168.0.10:3000`).

## Entrada pelo Google

Com o Google configurado, **a entrada no jogo é somente pelo botão “Continuar com o Google”**. No primeiro acesso, a
pessoa escolhe o nome no jogo, informa a **data de nascimento** (obrigatória) e monta o personagem. Para o grupo aparece
só o dia e o mês (para os parabéns); o ano fica privado.

- **Sem o `GOOGLE_CLIENT_ID` configurado, ninguém consegue entrar.** Coloque o ID no arquivo `.env` (veja abaixo).

### Como criar o Client ID

1. Acesse https://console.cloud.google.com e crie um projeto (por exemplo, “Servos”).
2. Em **APIs e serviços → Tela de consentimento OAuth** (ou “Google Auth Platform → Branding”), configure o app:
   nome, e-mail de suporte e público **Externo**. Não é preciso pedir nenhum escopo especial.
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha **Aplicativo da Web** e, em
   **Origens JavaScript autorizadas**, coloque o endereço do jogo: `http://localhost:3000` para testar no computador
   e o endereço `https://...` quando estiver hospedado. Não precisa preencher “URIs de redirecionamento”.
4. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`) e coloque no arquivo `.env`, na pasta do jogo:

```
GOOGLE_CLIENT_ID=SEU_ID.apps.googleusercontent.com
```

O `npm start` lê o `.env` sozinho. A “chave secreta do cliente” (`GOCSPX-...`) não é usada.

- Não é preciso “chave secreta”: o servidor confere a assinatura do Google em cada login.
- O jogo guarda só o identificador da conta Google, o e-mail, a data de nascimento (que só a própria pessoa vê) e o
  tipo de aparelho da última entrada (ex.: "Android 13 · Chrome"), que só a coordenação vê no Quadro das Fases (auditoria).
- O Google só permite o login em `localhost` ou em endereços `https://`. Pelo IP da rede Wi-Fi (`http://192.168...`),
  o botão não funciona; para o grupo jogar de casa, hospede o jogo com `https`.

## Primeiros passos

- A **primeira pessoa que se cadastrar vira a coordenação** (pode pausar membros, remover contas e passar a coordenação para outros).
- Cada pessoa entra com a conta Google, escolhe o nome, informa a data de nascimento e monta seu personagem.
- Membros **pausados** (viajando, doentes) não contam para concluir a fase. Isso é feito no Quadro das Fases.

## Onde fica cada coisa

| Lugar | O que tem |
|---|---|
| Igreja Matriz | Ambão (Lectio Divina) e Sacrário (visita ao Santíssimo) |
| Salão Paroquial | Quadro das Fases, Mural da Palavra e lousa do Quiz |
| Centro de Pastoral | Imagem de Nossa Senhora (Terço) |
| Bairro da Paróquia | Lotes para construir a cidade |

Controles: setas/WASD (duas juntas = diagonal) ou toque/clique para andar · **E**/Espaço para interagir ou sentar nos bancos, sofá e cadeiras · **Enter** para o chat.

## Quiz: automático ou com IA

Por padrão, o quiz é **gerado automaticamente** a partir das leituras (complete a frase, passagem do Evangelho, livro da
primeira leitura, refrão do salmo). Funciona sem configurar nada.

Para perguntas de **interpretação** mais ricas, o servidor pode usar o Claude (modelo `claude-opus-5-5`): basta definir a
variável `ANTHROPIC_API_KEY` com uma chave da API da Anthropic. É uma chamada por dia (o quiz fica guardado), por volta
de US$ 0,10 por dia. Se a IA falhar, o jogo usa o gerador automático. Para desligar a IA mesmo com a chave: `QUIZ_IA=0`.

Para o quiz valer tijolos mas **não** ser exigido para concluir a fase: `QUIZ_OBRIGATORIO=0`.

## Testar outros dias e horários (desenvolvimento)

- No navegador: `?hora=20` (noite), `?hora=9.95&vel=20` (missa acelerada), `&vel=0` congela.
- `?cidade=completa` é um **modo de teste** só na sua tela: todos os lotes construídos (dá para entrar nos prédios), um
  terreno vazio (o primeiro à direita da avenida) e 999 tijolos de teste para construir, mobiliar, decorar e comprar
  acessórios, sem as travas de fases e membros. Nada vai para o servidor; recarregar a página zera tudo. Combine com a hora:
  `?cidade=completa&hora=20` para ver a cidade pronta à noite.
- No servidor: `DATA_TESTE=2026-12-20` finge outra data (Novena, Natal, Quaresma…); `HORA_TESTE=9.95 VEL_TESTE=30`
  acelera o relógio da missa (para testar os tijolos da missa). Não use em produção.

## Colocar online para o grupo todo

Para o pessoal jogar de casa, hospede o servidor em um serviço que rode Node.js e suporte WebSocket
(ex.: Railway, Render, Fly.io ou um VPS). Pontos importantes:

- Comando de início: `npm start`. A porta vem da variável `PORT`.
- Os dados ficam em `data/db.json`, ou num Postgres se houver `DATABASE_URL` (recomendado: veja abaixo).
  Sem nenhum dos dois persistente, os cadastros e as fases somem quando o servidor reinicia.
- O fuso horário das fases é `America/Sao_Paulo` (mude com a variável `GAME_TZ`).

**No Render:** o arquivo `render.yaml` já deixa tudo pronto (plano Starter, disco de 1 GB em `/var/data`).
No painel do Render: *New → Blueprint* → escolha o repositório do GitHub. Depois, no Google Cloud
(*Credenciais → seu Client ID → Origens JavaScript autorizadas*), adicione o endereço `https://….onrender.com`.
O `render.yaml` está no plano **gratuito**: para não dormir, um monitor externo (ex.: UptimeRobot) chama
`https://….onrender.com/healthz` a cada 5 minutos. Como o disco do plano grátis é apagado a cada deploy,
os dados ficam num **Postgres grátis do Supabase** (variável `DATABASE_URL`).

### Banco de dados no Supabase

1. Em supabase.com crie um projeto (região *South America (São Paulo)*) e guarde a senha do banco.
2. No projeto: **Connect → Session pooler** e copie o endereço `postgresql://postgres.xxxx:[SENHA]@aws-…pooler.supabase.com:5432/postgres`,
   trocando `[SENHA]` pela senha. Use o *Session pooler*: a conexão direta (`db.xxxx.supabase.co`) não funciona a partir do Render.
3. No Render, coloque esse endereço em `DATABASE_URL`. Na primeira vez o jogo cria sozinho a tabela `jornada_dados`.
4. Opcional (mais seguro): em *Database Settings → SSL Configuration* baixe o certificado e cole o conteúdo em `DATABASE_CA`.
   Sem ele a conexão é criptografada, mas o certificado não é verificado.

O projeto grátis do Supabase pausa após 7 dias sem uso; o jogo faz uma consulta leve a cada 12 horas para evitar isso.
Se o banco estiver fora do ar, o servidor não sobe (de propósito: começar vazio apagaria os dados).

**Deploy sem perder nada:** o Render liga o servidor novo antes de desligar o antigo. O novo espera o antigo gravar
tudo e sair (até ~1 s em geral; até 30 s se o antigo travou) e só então lê os dados. Nesse meio tempo a página mostra
"Atualizando o jogo…" e os jogadores reconectam sozinhos. Um servidor antigo nunca grava por cima do novo.

**Levar os dados do seu computador para o banco** (ex.: sua conta e seus tijolos): no Render, pause o serviço (*Suspend*),
rode `DATABASE_URL='postgresql://…' npm run enviar-dados -- data/db.json` e depois religue (*Resume*).
O script mostra o que há no arquivo e no banco e pede confirmação antes de substituir.

## Conversa por voz (quem senta junto)

No **Salão Paroquial** é diferente: basta entrar para conversar com todos que estão lá dentro, sentados ou não. O Salão tem um palco, a lousa do quiz na parede da direita, fileiras de cadeiras viradas para ele e duas mesas perto da porta.

Quem senta no mesmo banco da praça, no mesmo sofá ou à mesma mesa (cadeiras encostadas na mesa) vê o botão
**🎙️ Conversar por voz**. Cada pessoa escolhe se entra; dá para silenciar ou sair, e ao levantar a conversa fecha
e o microfone é solto. Os bancos da igreja ficam de fora.

- O áudio vai **direto entre os aparelhos** (WebRTC). O servidor só apresenta um ao outro: não ouve nem grava nada.
- Os navegadores só liberam o microfone em **https://** (ou em `localhost`). Pelo IP da rede Wi-Fi (`http://192.168…`)
  a conversa por voz não funciona; quando o jogo estiver online, use um endereço com https.
- Em algumas redes de celular a conexão direta falha. Se isso acontecer, configure um servidor TURN
  (ex.: coturn ou um serviço pago) com as variáveis `TURN_URL` (ex.: `turn:turn.exemplo.com:3478`), `TURN_USER` e `TURN_PASS`.

## Privacidade

- A entrada é só pela conta Google; o jogo não guarda senha nenhuma.
- A oração pessoal escrita na Lectio (Oratio) **não sai do aparelho**: não é enviada nem salva.
- No Mural vai apenas a palavra ou frase que a pessoa escolher compartilhar.
- A conversa por voz não passa pelo servidor nem é gravada.

## Estrutura

```
server.js          servidor HTTP + WebSocket, fases, missões, persistência
public/index.html  página do jogo
public/style.css   visual da interface
public/js/map.js   mapa (compartilhado com o servidor)
public/js/art.js   pixel art dos cenários e personagens (gerada por código)
public/js/main.js  motor do jogo: rede, movimento, câmera, desenho
public/js/ui.js    telas: login, avatar, Lectio, Terço, Quadro, Mural
public/js/prayers.js  orações e mistérios do terço
public/js/city.js  catálogo de construções e recompensas em tijolos
quiz.js            gerador do quiz (automático e com IA)
```

A liturgia diária vem da API pública https://liturgia.up.railway.app. Se ela estiver fora do ar, o jogo
pede para a pessoa ler o Evangelho no missal ou num aplicativo e segue normalmente.

## Notificações no celular

Quando alguém lembra um irmão de rezar (ou reza pela intenção dele, dá parabéns…) e ele está fora do jogo,
chega um aviso no celular. Funciona no Android e no computador pelo navegador, e no iPhone só com o jogo
adicionado à tela de início (iOS 16.4+). Cada pessoa ativa no cartão que aparece depois do login ou em 👤 → ⚙️ Ajustes.

Avisos diários (`AVISOS_DIARIOS` no `server.js`): às **19h55** todos recebem que a missa das 20h vai começar, e às **15h**
quem ainda não cumpriu as missões (e não está descansando) recebe o que falta. Quem está no jogo vê o aviso na tela.

Precisa de um par de chaves VAPID nas variáveis de ambiente `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`
(gere com `npx web-push generate-vapid-keys`). Sem elas o jogo funciona normalmente, só sem os avisos.
Não troque as chaves depois de publicadas: quem já ativou deixaria de receber até ativar de novo.
