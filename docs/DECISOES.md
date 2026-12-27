# Decisões

## Regras do Easy SKU que mudaram em relação ao Python

- **Número nunca é cortado.** O programa original podia transformar "1500 PSI" em "150 PSI" ao encurtar. Agora, palavra com número fica inteira ou sai inteira, com ou sem marca. Isso vale também para "1.500" e "110-220V", que saem como "1 500" e "110 220V" porque o ponto e o hífen são proibidos. Uma marca como "3K" não é achada dentro de "13K". A versão atual em Python segue a mesma regra. Para sair "2.5MM" em vez de "2 5MM", troque `pontoNoNumero` em Configurações do programa ou em `programas/easy-sku/js/exemplos/regras.js`, que vale para os testes.
- **A conferência da ficha usa a mesma regra da descrição.** Em Python as duas são um pouco diferentes: o Analyzer deixa no texto as outras marcas da lista e escreve a marca do e-commerce só com a inicial maiúscula.
- **SKU pintado com o programa fechado.** Se a semana venceu entre uma leitura e outra, os SKUs novos entram na semana que está fechando, com a data marcada como aproximada. Em Python eles não eram contados.
- **Relatório de erro.** A contagem de problemas ignora o cabeçalho do documento, que em Python era contado como problema.
- **Primeira linha do e-commerce.** Na ficha, os produtos começam na linha 7 da guia básica e na linha 5 da guia de e-commerce. O programa em Python lê as duas na mesma linha e, por isso, junta a descrição de um produto com a marca de outro. Aqui cada guia tem a própria primeira linha (`MODELO_PADRAO`, em `programas/easy-sku/js/nucleo/ficha.js`).
- **Medidas em minúsculas no e-commerce.** "60X60Cm" sai "60x60cm". W, V e L ficam maiúsculos, e "3M", "5G" e "Tamanho 2 M" só ficam em maiúsculas quando vieram assim. A regra é a mesma do Python.
- **Previsão da semana.** A partir do dia 3, é o que já entrou, dividido pelos dias que passaram, vezes os dias da semana de cadastro. Nos dois primeiros dias o ritmo engana, então vale a média das semanas completas. Esta conta foi escrita para o site: a versão em Python que serviu de base não traz uma para copiar.

## Os programas funcionam dentro do site

- Cada programa mora inteiro em `programas/`, com o próprio HTML, e abre em uma moldura (`iframe`) dentro da página do portfólio. Assim o CSS e o código de um não mexem no outro, e cada um também abre sozinho.
- O endereço depois do `#` diz o que aparece: `#programa-easy-sku` abre o programa e `#programa-westsup-fotos` abre a ferramenta já com o exemplo. A moldura só é criada quando alguém abre, e continua como estava depois de sair.
- Baixar arquivo é um pedido do programa para a página (`js/programas.js`). Em um site comum o navegador baixa direto. Dentro da prévia do Claude, quem salva é o visualizador; `.xlsm` vai em um `.zip`, porque ele não aceita esse tipo. A página responde se o arquivo foi baixado, e o programa espera essa resposta: `baixar()` devolve verdadeiro ou falso, e nenhuma tela diz "baixado" antes disso.
- Dentro de uma página de outro endereço o navegador não deixa gravar em pastas. Todas as ferramentas de foto do WESTSUP então entregam um `.zip`. "Renomear para Subir" e "Separando vistas" só gravavam em pasta e ganharam esse caminho aqui; em "Separando vistas" o `.zip` tem uma pasta para cada destino. A frase que explica isso na tela fica em um lugar só (`SEM_PASTA`, em `js/nucleo/arquivos.js`).
- O WESTSUP daqui é uma cópia. Mudou no repositório dele, copie de novo e refaça os ajustes de `js/nucleo` (`moldura.js`, `zip.js`, `arquivos.js`, `leitor_de_fotos.js`), de `app.js`, de `js/ui`, das telas que baixam arquivo (`js/abas`: procure por `await baixar` e `SEM_PASTA`) das fotos de exemplo (`paraTestar`, em `js/exemplos`) e do exemplo que já vem dentro da ferramenta (`js/exemplos/na_ferramenta.js` e tudo que usa `naFerramenta` ou `doExemplo`).
- Toda ferramenta abre com o exemplo dentro, preenchida pelos próprios campos e botões dela. A planilha só aparece quando a pessoa clica. O exemplo é só da tela: não fica guardado no navegador, e o que a pessoa põe entra no lugar dele.
- No exemplo da Vitrine, a planilha com as fotos abre sozinha; fechar volta para o antes e depois.
- Os móveis do cartão do WESTSUP (`js/moveis`) vieram da apresentação dele, com o mesmo desenho e uns 77% menos triângulos. Modelos prontos em `.glb` foram testados em outra ocasião e ficaram de fora: somam 1,5 MB, contra 19 KB dos móveis feitos em código, e parte deles pede crédito ao autor. A foto aparece na hora e o 3D entra depois; aparelho lento para a pilha como está, e quem pede menos movimento fica com a foto.
- Os exemplos com fotos oferecem um `.zip` com as mesmas fotos, já com os nomes do exemplo, para quem quer testar a ferramenta e não tem fotos à mão.
- O exemplo do relatório de erros abre com o documento pronto e mostra na tela como ele fica no Word.
- As planilhas de exemplo das descrições, do NCM e do CEST são montadas na hora com a regra de verdade (`programas/easy-sku/js/ui/planilha_exemplo.js`).
- O site que abriga tem design neutro. Cada portfólio abre com o design do próprio programa, e o quadradinho cresce até virar a página dele.
- O tema escuro saiu, porque agora cada portfólio tem as próprias cores.
- As fotos prontas foram geradas antes, com a ferramenta de verdade, porque o recorte leva alguns segundos por foto.
- As estimativas de tempo feito à mão aparecem escritas como estimativa.
