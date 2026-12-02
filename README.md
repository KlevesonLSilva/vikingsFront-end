# Vikings Bar — Frontend

Angular 18 (Standalone Components, Signals, `@if`/`@for`) · Angular Material (M3, tema escuro amarelo) · Tailwind CSS 3

## Executar
```bash
npm install
npm start          # http://localhost:4200
```
A URL da API fica em `src/environments/environment.ts` (padrão `http://localhost:8080/api`).

## Estrutura
```
src/app/
  core/
    auth/        AuthService (sessão em signals), guards (authGuard, guestGuard, roleGuard)
    estoque/     EstoqueAlertaService (signals): alerta permanente de estoque baixo no topo
    http/        interceptors (JWT, erros -> toast), CrudApi base, APIs (cadastros, contas, relatórios)
    toast/       ToastService + ToastContainerComponent
    models/
  shared/
    components/  button, card, stat-card, page-header, data-table, confirm-dialog, badge,
                 search-input, quantity-stepper, produto-card, mesa-card, filtro-periodo,
                 charts/ (line-chart, bar-list, segmented-bar)
    directives/  máscaras: appMoeda (R$), appMascara (CPF, telefone)
    utils/       formatação (R$, %, CPF, telefone, eixos), validadores, períodos
  features/
    auth/ layout/ inicio/ usuarios/
    clientes/    cadastro de clientes membros; saldo pré-pago (recarga, extrato, estorno)
    pdv/         PdvStore (signals), mesas, comanda, remoção, pagamento   (Fase 4)
    estoque/     cadastro ÚNICO de itens à venda: por unidade (controla estoque) ou por dose
                 (venda livre). Todos consultam; ADMIN/GERENTE cadastram/editam/ajustam
    compras/     entrada de estoque; item digitado que não existe é cadastrado automaticamente
                 histórico filtrável por período e por item
                 (/produtos, /insumos e /lotes-compra redirecionam para Estoque/Compras)
    relatorios/  DRE e dashboards                                        (Fase 5)
```

## Convenções
- Rotas administrativas: `canActivate: [roleGuard], data: { roles: ['ROLE_ADMIN', ...] }`.
- Para tratar um erro HTTP manualmente sem toast: `context: new HttpContext().set(SILENCIAR_ERRO, true)`.
- Cor de destaque: `brand-*` (amber); superfícies: `surface`, `surface-base`, `surface-raised`, `surface-border`.
- **Gráficos:** cores de série via `--viz-series-1..3` (paleta validada para daltonismo/contraste contra a
  superfície `#18181b`). A cor segue a entidade (Pix = 1, Cartão = 2, Dinheiro = 3; Receita = 1, Custo = 2).
  Texto de gráfico usa `--viz-text-*`, nunca a cor da série. Um eixo por gráfico.
- `input` dentro de `mat-form-field` não recebe o anel de foco global (o Material já indica o foco).
