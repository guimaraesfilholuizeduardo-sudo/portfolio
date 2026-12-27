<h1 align="center">Portfólio de Automações e Ferramentas</h1>

<p align="center"><b>Ferramentas e automações que eu criei por conta própria para resolver problemas.</b><br>
Hoje são dois programas, o Easy SKU e o WESTSUP. Os dois abrem inteiros dentro do site, já com um exemplo pronto.</p>

<p align="center"><a href="https://guimaraesfilholuizeduardo-sudo.github.io/portfolio/"><b>Abrir o site</b></a></p>

<p align="center"><a href="https://guimaraesfilholuizeduardo-sudo.github.io/portfolio/"><img src="docs/imagens/inicio.webp" width="960" alt="Página inicial do portfólio, com um cartão do Easy SKU e outro do WESTSUP"></a></p>

Os exemplos são fictícios: os produtos, códigos e textos foram inventados. As fotos são reais, do acervo em domínio público do [Cooper Hewitt, Smithsonian Design Museum](https://www.si.edu/openaccess).

## Easy SKU

Eu desenvolvi o Easy SKU para a Telhanorte e usava no meu trabalho lá. É um programa para auxiliar o cadastro e dar a visão dos SKUs:
quantos entraram no dia, na semana e no mês, e como a semana deve fechar.

O fluxo de cadastro era grande. Quando mudou o sistema onde chegavam as solicitações e as informações de cadastro, a fila aumentou,
e o Easy SKU foi uma mão na roda para colocar esses cadastros em dia. Com ele foram gerenciados e cadastrados mais de 7.000 SKUs.

### Painel de cadastros

A gente precisava medir quantos SKUs eram cadastrados para saber como estava o fluxo da semana. Isso também dava visão para os gerentes.

<img src="docs/imagens/easy-sku-painel.webp" alt="Painel do Easy SKU: SKUs de hoje, da semana e do mês, a previsão da semana e um gráfico com o total de cada semana">

### Correção de descrição

A descrição chegava fora do nosso padrão, no mínimo 50 por planilha. Ou a gente devolvia para os assistentes, que falavam com o fornecedor e com o
time de compras, ou arrumava uma por uma na mão. O programa ajusta todas de uma vez.

<img src="docs/imagens/easy-sku-descricoes.webp" alt="Correção de 50 descrições: o texto como chegou ao lado do texto no padrão">

### Conferir ficha

Lê a ficha inteira, mostra como cada célula chegou, como ficou e por que mudou, e devolve a planilha corrigida.

<img src="docs/imagens/easy-sku-ficha.webp" alt="Conferência de uma ficha de exemplo: antes, depois e o motivo de cada correção">

### As outras ferramentas

| Ferramenta | O que faz |
|---|---|
| **NCM e CEST** | Confere a quantidade de dígitos e coloca os pontos no lugar. |
| **Marcas e categorias** | Acha o código de uma marca ou categoria enquanto você digita. |
| **Contar cadastros** | Conta os SKUs pintados de amarelo na planilha e acompanha a semana de cada pessoa. |
| **Achar processo** | Procura as planilhas de um processo em uma pasta e nas subpastas. |
| **Relatório de erros** | Registra problemas de cadastro em Word, com título, texto e print. |
| **Macros do Excel** | Guarda as macros para achar e copiar rápido. |

## WESTSUP

Eu desenvolvi o WESTSUP na Westwing e usava no meu trabalho lá. São onze ferramentas em um programa só, para medidas, descrições, planilhas e fotos que
antes eram tratadas na mão, item por item. Cada atraso da rotina virou uma ferramenta.

<img src="docs/imagens/westsup-ferramentas.webp" alt="Tela inicial do WESTSUP, com o menu das onze ferramentas">

### Fotos e Vistas

Confere se a cor da foto bate com a da planilha, junta as fotos de cada código, renomeia, separa e deixa todas com fundo branco, no centro e do mesmo tamanho.

<img src="docs/imagens/westsup-fotos.webp" alt="Fotos e Vistas: cada código com a cor da planilha, as cores encontradas na foto e a situação">

A Vitrine monta um Excel com as fotos de cada código lado a lado.

<img src="docs/imagens/westsup-vitrine.webp" alt="Planilha da Vitrine: um código por linha, com quatro fotos de cada cadeira">

As outras dez: Concat de Tamanhos, Concat de Descrições, Limpar Espaços, Renomear Imagens, Configurador de Descrição, Renomear para Subir, Contabilizador,
Engordando Imagens, Extraindo Fotos e Separando por Final. O WESTSUP também tem um [site](https://guimaraesfilholuizeduardo-sudo.github.io/Westsup-web/) e um
[repositório](https://github.com/guimaraesfilholuizeduardo-sudo/Westsup-web) só dele.

## Como foi feito

- **Tudo roda no navegador.** Textos, planilhas e fotos são processados no próprio computador. Nada é enviado para um servidor.
- **Python que virou site.** Os dois eram programas de computador em Python. As regras foram reescritas em JavaScript, e as do Easy SKU são comparadas com a versão em Python em testes automáticos.
- **JavaScript puro.** Sem framework e sem etapa de montagem.
- **Três designs.** O site que abriga é neutro, e cada programa abre com as próprias cores e a própria letra.

Funciona melhor no Chrome e no Edge do computador. Para rodar, testar ou achar onde mudar cada coisa, veja [`docs/DESENVOLVIMENTO.md`](docs/DESENVOLVIMENTO.md).

---

<p align="center">Projeto pessoal, sem vínculo oficial com a Telhanorte ou a Westwing.</p>

<p align="center">Criado por <b>Luiz Eduardo Guimarães Filho</b> · <a href="https://www.linkedin.com/in/luiz-eduardo-guimaraes-filho-a8502330a">LinkedIn</a></p>
