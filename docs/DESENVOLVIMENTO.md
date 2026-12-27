# Desenvolvimento

Por que as coisas são assim: [DECISOES.md](DECISOES.md).

## Rodar

Não tem instalação nem etapa de montagem. Abra um servidor na pasta e entre em `http://localhost:8000`:

    python3 -m http.server

## Testes

    npm run teste              compara as regras do Easy SKU com as da versão em Python
    npm run teste:navegador    as páginas do portfólio e os programas abrindo dentro delas (precisa do Playwright)
    npm run teste:previa       o site dentro de outra página, como na prévia: arquivos baixados, recusados e indisponíveis
    npm run teste:easy-sku     cada ferramenta do Easy SKU, usada como uma pessoa usaria
    npm run teste:westsup      o exemplo de cada ferramenta do WESTSUP

## Onde fica cada coisa

| O que mudar | Onde |
|---|---|
| Textos da página, incluindo onde cada programa foi feito | `index.html` |
| Lista das outras ferramentas de cada programa | `js/portfolio.js` |
| O programa Easy SKU inteiro | `programas/easy-sku` |
| O programa WESTSUP inteiro (cópia do repositório dele) | `programas/westsup` |
| Como os programas abrem dentro da página e baixam arquivos | `js/programas.js` |
| Produtos, marcas e códigos dos exemplos do Easy SKU | `programas/easy-sku/js/exemplos` |
| Painel de SKUs: etapas, textos e desenho | `js/demo/painel.js` |
| Correção de descrição: etapas e textos | `js/demo/descricao.js` |
| Produtos usados na correção | `js/demo/exemplos_descricao.js` e `programas/easy-sku/js/exemplos/cinquenta.js` |
| Fotos e Vistas: etapas, textos e fotos | `js/demo/fotos.js` e `midia/fotos` |
| Botões de assistir, pausar e velocidade | `js/demo/tocador.js` |
| Cores e letra do site, do Easy SKU e do WESTSUP | `css/base.css` |
| Móveis em 3D do cartão do WESTSUP | `js/moveis` |
| Barra, entrada, quadradinhos e abertura de cada portfólio | `css/site.css` |
| Desenho das demonstrações | `css/demos.css` |
| Imagens do WESTSUP na entrada e na abertura | `midia/westsup-cartao.webp` e `midia/westsup-larga.webp` |
| Ícone do Easy SKU | `midia/icone.svg` |

Um portfólio novo pede um `<li>` na lista `portfolios`, uma `<div class="vista">` com a página dele, a pasta do programa em `programas/` e as cores em `css/base.css`.

Uma demonstração nova é uma lista de etapas mais uma função que desenha o palco em cada uma. `js/demo/tocador.js` explica no começo do arquivo.

## Fotos

As fotos são do acervo do [Cooper Hewitt, Smithsonian Design Museum](https://www.si.edu/openaccess), em domínio público (CC0). Os três tamanhos de cada uma
(original, recortada e pronta) foram feitos pela ferramenta Fotos e Vistas do WESTSUP.
As letras são a Mona Sans (site), a Anek Latin (Easy SKU) e a Host Grotesk (WESTSUP), com as licenças em `css/fontes`.
Os móveis em 3D são imagens da cena do site do WESTSUP.
