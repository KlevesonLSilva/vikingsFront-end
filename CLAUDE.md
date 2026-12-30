# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Frontend do **Vikings Bar**: Angular 18 (Standalone Components, Signals, control flow `@if`/`@for`), Angular Material
(M3, tema escuro com amarelo) e Tailwind CSS 3. Consome a API do `../vikingsBack-end` (`src/environments/environment.ts`,
padrão `http://localhost:8080/api`). A especificação original está em `../especifica_o_para_ia.md`. Textos de UI,
código e commits são em **português**.

## Comandos

```bash
npm start          # ng serve em http://localhost:4200 (precisa do backend rodando)
npx ng build       # build de produção — é a verificação usada (tipagem dos templates + budgets do angular.json)
```

- Não há lint configurado nem testes unitários (`ng test`/Karma existe, mas não há arquivos `*.spec.ts`).
- O `ng serve` às vezes fica preso num erro de compilação antigo depois de edições em sequência: se o erro não bater com
  o código atual, reinicie o servidor.

## Arquitetura

- `core/`: serviços singleton — `auth/` (sessão em signal persistida em `localStorage`, guards `authGuard`,
  `guestGuard`, `roleGuard`), `http/` (interceptors e clientes da API), `toast/`, `estoque/`, `models/`.
- `shared/components/`: componentes reutilizáveis, todos exportados pelo barrel `index.ts` (importe de lá).
- `shared/directives/`: máscaras como `ControlValueAccessor`. Todo campo de dinheiro usa `appMoeda` (o controle recebe
  `number`; dígitos entram pelos centavos) com `floatLabel="always"`, prefixo `R$` e `placeholder="0,00"`. CPF e
  telefone usam `appMascara="cpf" | "telefone"` (o controle guarda só dígitos).
- `features/`: telas carregadas sob demanda pelas rotas em `app.routes.ts`. Rotas restritas usam
  `canActivate: [roleGuard], data: { roles: GESTORES }`.
- Componentes são standalone, `ChangeDetectionStrategy.OnPush`, com template inline e `input()/output()/model()`.

### HTTP e erros
`authInterceptor` injeta o Bearer JWT; `errorInterceptor` converte **todo** erro HTTP em toast (o backend devolve
`ApiError` com `mensagem`) e faz logout no 401. Telas não exibem erro por conta própria — só tratam `error` para
desligar estados de carregamento. Para tratar um erro manualmente, envie `context: new HttpContext().set(SILENCIAR_ERRO, true)`.
Clientes REST de cadastro estendem `core/http/crud-api.ts`.

### Tabelas paginadas no servidor
Toda `app-data-table` de tela é paginada pelo backend (`GET .../pagina`, `Pageable`). A tela cria um
`EstadoPagina<T>` (`shared/utils/paginacao.ts`) com a função que busca uma página lendo os próprios filtros, e liga
`[data]="pag.itens()" [loading]="pag.carregando()" [total]="pag.total()" [pageIndex]="pag.pagina()"
[pageSize]="pag.tamanho()" (paginar)="pag.mudar($event)"`. Informar `[total]` é o que faz o paginador aparecer.
- Depois de salvar/excluir chame `pag.carregar()`; quando um filtro muda, `pag.primeira()`. Não altere a lista local.
- Busca e filtros vão como parâmetros (o servidor filtra): campos de busca usam `toObservable(busca)` com
  `skip(1), debounceTime(300)` (ver Membros e Estoque).
- Totais e opções que dependiam da lista inteira vêm de endpoint próprio (`LoteCompraApi.resumo` em Compras).
- `CrudApi.listar()` (lista completa) continua para seletores, catálogo do PDV, `EstoqueAlertaService` e gráficos.

### Contas fechadas (histórico)
`features/contas/contas-fechadas` (menu "Contas fechadas", rota `/contas`, sem garçom) lista contas FECHADA/PAGA via
`ContaApi.pagina`, com filtro de período (pelo fechamento), tipo, situação e busca. Clicar na linha (`[clicavel]` +
`(linha)` do `app-data-table`) abre `conta-detalhe-dialog`, somente leitura: produtos com `app-lancamentos-item`,
pagamentos e totais (`ContaApi.buscar`). Templates de coluna recebem a linha como `any`: indexar um `Record` tipado
dentro deles não compila — use uma função do componente (ver `labelDe`/`iconeDe`).

### Formulários das telas de lista
Estoque, Membros e Usuários editam num card no topo da página, não em diálogo. Como a linha clicada quase sempre está
fora da vista, `abrirForm()` termina com `afterNextRender(() => this.mostrarForm(), { injector })`, que rola até o card
(`#formBox` com `scroll-mt-20`, que compensa o cabeçalho fixo) e foca o primeiro campo — sem isso o lápis parece morto.
Em Usuários o `PUT /api/usuarios/{id}` só altera nome, perfil e `ativo`: o login é imutável (campo desabilitado) e a
senha tem fluxo próprio (botão da chave). Trocar o próprio perfil pede confirmação e só vale no próximo login, porque o
JWT já emitido carrega o perfil antigo.

### Estoque, compras e PDV (estado em signals)
- **Estoque é o cadastro único do que se vende**: `ItemApi` → `/api/itens`, com itens `UNIDADE` (controla estoque) ou
  `DOSE` (venda livre). Uma `DOSE` que preenche **`dosesPorGarrafa`** passa a contar estoque **em doses**: a tela de
  Compras troca os rótulos para "Garrafas compradas"/"Preço da garrafa" e mostra o custo por dose previsto, e o Estoque
  exibe quantidade, mínimo e valor como nos itens por unidade (badge "Sem doses · repor" no lugar de "Zerado", porque a
  venda não trava). `temEstoque(i)` = `tipo === 'UNIDADE' || !!i.dosesPorGarrafa` é o teste usado nessas telas.
  As antigas rotas `/produtos`, `/insumos` e `/lotes-compra` redirecionam para Estoque/Compras.
- `core/estoque/EstoqueAlertaService` guarda a lista global de itens: é iniciado pelo `ShellComponent`, alimenta o
  alerta de estoque baixo no cabeçalho e é a fonte de dados das telas Estoque, Compras e Relatórios. Chame `carregar()`
  depois de qualquer operação que mude estoque.
- `features/pdv/pdv.store.ts` (`PdvStore`) concentra mesas, comanda e catálogo do PDV. Adições de item passam por uma
  fila `concatMap` (toques rápidos não geram corrida); quando a fila esvazia, recarrega produtos (`disponivel` →
  "Restam N"/"Esgotado") e o `EstoqueAlertaService`. O catálogo do PDV vem de `/api/produtos`.
- `features/pdv/catalogo-produtos.component.ts` é o catálogo de toque (busca, categorias, quantidade por toque) usado
  pela comanda e pela **venda direta** (`/pdv/venda-direta`). Na venda direta o carrinho fica só na tela; o backend
  recebe tudo numa única chamada (`ContaApi.vendaDireta`), e a entrada `reservado` desconta o carrinho do "Restam N".
- O histórico de Compras pede ao backend só o período escolhido (`/api/lotes-compra?de=&ate=`) e monta as opções de
  "Filtrar por item" a partir das próprias compras — um item que virou DOSE (ou foi excluído) continua filtrável.
- Filtros de período usam `shared/components/filtro-periodo` + `shared/utils/periodo.ts` (atalhos, De/Até, "Tudo"
  opcional via `[comTudo]`); Relatórios e Compras compartilham esse componente.
- **Saldo do membro** = crédito pré-pago. Recarga e extrato ficam no diálogo `features/clientes/saldo-cliente-dialog`;
  a forma `SALDO` aparece no painel de pagamento só em conta de membro (limite = menor entre restante e
  `conta.clienteSaldo`) e na venda direta com escolha do membro. `MetodoCaixa` (= sem SALDO) tipa recargas e os
  recebimentos dos relatórios.
- **Horários dos lançamentos**: `ItemConta.lancamentos` (horário, quantidade, usuário; tipo `LANCAMENTO|ESTORNO|PERDA`)
  é exibido por `shared/components/lancamentos-item` — na comanda do PDV abre ao tocar no nome do item (um por vez,
  signal `historico`) e no extrato do saldo aparece sob cada item da conta expandida. Chega vazio na listagem de contas
  e em itens antigos, então o template sempre testa `i.lancamentos?.length`.
- Campos de custo chegam `null` para perfis não gestores; a UI esconde colunas de custo com `auth.temPerfil(...)`.

### Estilo e gráficos
- Tokens Tailwind: `brand-*` (amber, destaque) e `surface`, `surface-base`, `surface-raised`, `surface-border`.
- `src/styles.scss` contém correções do conflito Tailwind × Material que **não devem ser removidas**: a linha vertical
  no contorno dos campos (`.mdc-notched-outline__notch`) e o anel de foco global, que não se aplica a inputs.
- Gráficos (`shared/components/charts/`) são SVG próprios, sem biblioteca. As cores de série vêm de `--viz-series-1..3`
  (paleta validada para daltonismo e contraste contra `#18181b`); a cor segue a entidade (Pix=1, Cartão=2, Dinheiro=3;
  Receita=1, Custo=2), o texto nunca usa a cor da série e cada gráfico tem um único eixo Y.

### Particularidades do Angular 18 já encontradas
- `as` só é aceito no `@if` principal (não em `@else if`).
- Desligar e religar um signal no mesmo ciclo (`set(false)` seguido de `set(true)`) **não** recria o bloco `@if`: o
  Angular só enxerga o valor final, então o `ngOnInit` do filho não roda de novo e o formulário fica com os dados
  antigos. Para recriar de verdade, use uma chave — `@for (chave of [abertura()]; track chave)` (ver Estoque).
- `setValue` de um FormGroup lança erro se QUALQUER campo receber `undefined` — e o formulário fica vazio, sem
  erro visível na tela. Campo novo que o backend ainda pode não devolver vai com `?? null` (ver `item-form`).
- `effect` que chama métodos que escrevem signals deve usar `untracked(...)`, para não recriar dependências.
- Classes Tailwind com `:` (ex.: `lg:grid-cols-4`) vão em `[class]="..."`, não em `[class.lg:...]`.
- Em grids, cards e gráficos precisam de `min-w-0` para não alargar a página no celular.
