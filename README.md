# YT Download JAM

App web instalável (PWA) com a cara do YouTube: **pesquise, assista e baixe** vídeos. A interface é escura, responsiva e funciona no computador e no celular, sem cadastro nem login.

**Acesse:** https://yout-download-jam.web.app

![Tela inicial no computador, com categorias, miniaturas, duração e visualizações](docs/images/home-desktop.png)

## Como funciona

1. **Pesquisar.** A barra de busca consulta o YouTube diretamente ([site/js/search.js](site/js/search.js)). Os resultados aparecem em uma grade com miniatura, **duração**, título, canal, **visualizações** e data, como no YouTube.
2. **Assistir.** Clicar em um vídeo abre a tela de reprodução ([site/js/player.js](site/js/player.js)) com o player oficial do YouTube, os detalhes do vídeo e uma lista de relacionados. O endereço vira `/#v=ID`, então dá para compartilhar o link de um vídeo e o botão Voltar do navegador funciona.
3. **Baixar.** O botão **Download** abre o [yout.com](https://yout.com) já no vídeo certo, e lá você escolhe o formato (MP3, MP4, WAV) e clica em baixar. O link é montado por [site/js/convert.js](site/js/convert.js):

   | O que você estava vendo | Link aberto pelo botão Download |
   |---|---|
   | `https://www.youtube.com/watch?v=FF6mFTPlKHE&list=RDFF6mFTPlKHE&start_radio=1` | `https://yout.com/video/?url=https://www.youtube.com/watch?v=FF6mFTPlKHE&pl=RDFF6mFTPlKHE` |

   O app não converte nem hospeda arquivos: quem converte e entrega o download é o yout.com.

   ![Página do yout.com aberta pelo botão Download, já no vídeo escolhido, com formato (MP3, MP4, WAV), qualidade e o botão Format Shift](docs/images/yout-download.png)

   Na página do yout.com, escolha o **formato** e a **qualidade** e clique em **Format Shift** para baixar. O serviço é de terceiros: a qualidade mais alta e algumas opções (como baixar a playlist inteira) são de plano pago, e a página pode mostrar anúncios.

![Resultados de uma busca](docs/images/busca-desktop.png)

### No celular

O layout vira uma coluna, e o botão **Instalar app** aparece no cabeçalho (Android e computador). No iPhone, use Compartilhar → Adicionar à Tela de Início.

![Tela inicial no celular](docs/images/home-celular.png)

## Recursos

- Interface estilo YouTube em **tema preto**, responsiva (computador e celular).
- **Busca** com categorias rápidas (Música, Jogos, Filmes, Notícias e outras) e esqueleto de carregamento.
- **Duração, visualizações e data** nos cards, nos relacionados e na tela do player.
- **Player** incorporado, com link compartilhável por vídeo e botão para abrir direto no YouTube.
- **Download** em um clique, via yout.com, com suporte a playlist (`&pl=`).
- **App instalável (PWA):** ícone próprio, tela cheia e abertura mesmo sem internet (o esqueleto do app e a última busca ficam guardados), pelo service worker [site/sw.js](site/sw.js).
- **Busca de reserva** quando a cota diária da API do YouTube acaba, sem o usuário perceber.
- **Cache de buscas** por 24 horas, para gastar menos cota.
- Sem cadastro, sem login, sem anúncios.

## Rodar localmente

Requisitos: Node.js 22.15 ou mais novo. Não há dependências para instalar.

```bash
npm start     # abre http://localhost:3000
npm test      # roda a suíte de testes
```

Use a porta 3000: é a que a chave de API aceita para desenvolvimento local.

## Configuração

Tudo fica em [site/js/config.js](site/js/config.js):

| Opção | Para que serve |
|---|---|
| `YT_API_KEY` | Chave da **YouTube Data API v3**. Ela vai no código do site, então **precisa ser restrita** no Google Cloud: por domínio (referenciadores HTTP) e somente para a YouTube Data API v3. |
| `YT_FALLBACK_URL` | Endereço do worker de busca de reserva (veja abaixo). Vazio desliga a reserva. |

Para usar sua própria chave: ative a YouTube Data API v3 no seu projeto do Google Cloud, crie uma chave de API, restrinja aos seus domínios e troque o valor em `config.js`.

**Cota da API:** o plano gratuito dá 10.000 unidades por dia. Cada busca custa 100 (mais 1 para trazer duração e visualizações), ou seja, cerca de **100 buscas por dia** somando todos os usuários. O cache de 24 horas ajuda a economizar.

**Busca de reserva:** quando a API responde que a cota acabou, o app consulta um **Cloudflare Worker** gratuito ([worker/index.js](worker/index.js)) que busca no YouTube e devolve a lista no mesmo formato. Ele só atende os domínios do app. Para publicar o seu: `cd worker && npx wrangler deploy`, e coloque o endereço gerado em `YT_FALLBACK_URL`.

## Deploy

O deploy é automático pelo GitHub Actions ([.github/workflows/pages.yml](.github/workflows/pages.yml)) a cada push na `main`:

1. Roda os testes (`npm test`). Se falharem, nada é publicado.
2. Publica a pasta `site/` no **Firebase Hosting** (`firebase.json`) e no **GitHub Pages**.
3. Publica o worker na Cloudflare, se os secrets existirem.

Secrets do repositório (Settings → Secrets and variables → Actions):

| Secret | Uso |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Chave de conta de serviço do Firebase, para publicar no Hosting. |
| `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` | Para publicar o worker de busca de reserva (opcional). |

No GitHub Pages, a fonte deve ser **GitHub Actions** (Settings → Pages). Nunca versione chaves de serviço: o `.gitignore` já ignora arquivos `*-firebase-adminsdk-*.json`.

## Limitações

- **A cota diária da API** limita a cerca de 100 buscas por dia. Depois disso entra a busca de reserva, que pode ser bloqueada pelo YouTube em alguns momentos.
- **O player incorporado depende do YouTube.** Em algumas redes, como as corporativas ou de áreas de trabalho remotas, o YouTube pode pedir login ("confirme que você não é um bot") ou bloquear o vídeo. Nesse caso, use o botão **Assistir no YouTube**, que abre o vídeo original.
- **O download depende do yout.com.** Formato e qualidade são escolhidos na página dele, que ignora esses parâmetros no link. O serviço pode ter limites de uso.
- **iPhone:** não existe botão automático de instalação; use Compartilhar → Adicionar à Tela de Início.

## Estrutura do projeto

```
site/                    o app (HTML, CSS e JavaScript puro, sem build)
  index.html             página única
  css/style.css          tema preto e layout responsivo
  js/app.js              liga tudo à tela: busca, rotas, download, instalação
  js/search.js           YouTube Data API, cache e busca de reserva
  js/ui.js               desenho dos cards (com proteção contra HTML malicioso)
  js/player.js           tela de assistir e relacionados
  js/convert.js          link do YouTube -> link do yout.com
  js/download.js         ação do botão Download
  js/format.js           duração e visualizações (mm:ss, "1,2 mi")
  js/icons.js            ícones SVG
  js/config.js           chave da API e endereço do worker
  sw.js                  service worker (app instalável e modo offline)
  manifest.webmanifest   dados do app instalável
  icons/                 ícones do app (gerados por scripts/make-icons.mjs)
worker/                  busca de reserva (Cloudflare Worker)
  index.js               entrada do worker
  ytsearch.js            consulta ao YouTube
  handler.js             regras (origens permitidas, limites)
tests/                   testes automatizados (node:test)
scripts/                 servidor local e gerador de ícones
firebase.json            configuração do Firebase Hosting
docs/images/             capturas de tela deste README
```

## Testes

`npm test` roda a suíte (módulo `node:test`, sem dependências), que cobre a conversão de links, a busca e o cache, a formatação, a proteção contra HTML injetado, o service worker, o PWA e este README. Alguns testes fazem **chamadas reais** à API do YouTube e ao worker.

## Aviso legal

Este projeto é independente e **não é afiliado, patrocinado nem aprovado pelo YouTube ou pelo Google**. Baixar vídeos do YouTube pode ir contra os Termos de Serviço da plataforma e envolver direitos autorais. Use apenas para conteúdo que você tem direito de baixar. O app não hospeda, converte nem distribui vídeos; ele encaminha para um serviço de terceiros.
