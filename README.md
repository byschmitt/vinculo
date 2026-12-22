# Vínculo

**[Experimentar a demonstração](https://byschmitt.github.io/vinculo/)** · [Abrir o editor](https://byschmitt.github.io/vinculo/editor.html)

Uma pessoa chega à bio de uma loja com 30 € para gastar em um presente. Qual peça cabe no orçamento? No Vínculo, ela escolhe **Oferecer até 30 €** e vê uma caneca de 24 €, o motivo da sugestão e um exemplo de uso. Também pode abrir o catálogo inteiro.

Projeto pessoal de [Alan Schmitt](https://github.com/byschmitt). Este repositório reúne a demonstração interativa e o código do protótipo.

> **English** · Vínculo is a link-in-bio prototype for small businesses. Visitors can browse a catalog or answer one question to get a recommendation. A visual editor lets creators move and resize blocks while checking the mobile layout. The demo runs offline with fictional profiles.

![Loja de cerâmica com uma pergunta sobre a intenção de compra, uma caneca e uma jarra](docs/loja.jpg)

## Como experimentar

Baixe o ZIP do repositório, extraia a pasta e abra [index.html](index.html) no navegador. Nenhuma instalação é necessária para usar a demo. As fontes e as imagens estão no pacote.

1. Em **Loja**, escolha **Oferecer até 30 €**. No celular, abra primeiro **Ajude-me a escolher**. Veja o detalhe da caneca e use **Ver tudo** para voltar ao catálogo.
2. Alterne entre **Fotografia** e **Consultoria**. Cada perfil tem ofertas, perguntas e uma composição própria.
3. Abra **Editar bio**. Arraste um bloco pela alça superior ou use as setas do teclado com a alça em foco. O controle no canto inferior muda o tamanho. A prévia mostra a ordem dos blocos no celular.
4. Clique em **Guardar** e depois em **Ver bio**. Para voltar à composição inicial, use **Restaurar layout original** e confirme em **Guardar**.

A interface usa português de Portugal e preços em euros. Os perfis, serviços e valores são fictícios. Os pedidos e agendamentos terminam em uma simulação.

[Ver a sugestão no celular](docs/sugestao.jpg) · [Abrir o código do editor](editor.js)

![Editor com três blocos em uma grade de 12 colunas e a prévia da bio no celular](docs/editor.jpg)

## Como funciona

| Parte | Implementação |
| --- | --- |
| [Catálogo](bio-profiles.js) | Cada escolha aponta para uma oferta com preço, justificativa e exemplo. As recomendações seguem regras locais. |
| [Página da bio](bios.js) | JavaScript, HTML semântico e CSS Grid. A URL identifica o perfil e o histórico preserva a escolha do visitante. |
| [Editor](editor.js) | Pointer Events e teclado controlam os blocos. A prévia recebe a composição por `postMessage` sem recarregar a página. |
| [Validação](bio-layout.js) | A grade de 12 colunas rejeita sobreposições e blocos fora dos limites. A posição e o tamanho ficam no `localStorage` por perfil. |

A demo não exige login, conexão com APIs ou banco de dados. Se o navegador bloquear o armazenamento local, o editor informa que não conseguiu salvar. A versão privada do projeto usa Next.js, TypeScript, APIs e PostgreSQL. O backend fica fora deste repositório.

## Testes

Para executar os testes, use Node.js 24 e npm. Na raiz do projeto, rode os comandos abaixo.

```sh
npm ci
npx playwright install chromium
npm test
```

- [Navegação](tests/bios.cjs) cobre os três perfis, seis escolhas, histórico, teclado e layouts em 320, 390, 1024 e 1440 px.
- [Editor](tests/editor.cjs) verifica arraste, redimensionamento, limites da grade, atualização da prévia e restauração independente por perfil.

O comando `npm run screenshots` gera as capturas em [docs](docs/) e verifica se essas telas abrem sem requisições externas.

## Melhorias futuras

- Desfazer e refazer alterações na grade.
- Exportar a composição em JSON e validar o arquivo ao importar em outro navegador.
- Ampliar os testes de interface para Firefox e WebKit.

## Licença

Código sob [Apache 2.0](LICENSE). Consulte os [avisos de autoria](NOTICE). As imagens da demonstração foram geradas com IA e ficam fora da licença do código. As fontes [DM Sans](media/LICENSE-dm-sans.txt) e [Instrument Serif](media/LICENSE-instrument-serif.txt) usam a SIL Open Font License 1.1.
