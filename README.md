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
    http/        authInterceptor (Bearer JWT), errorInterceptor (erros globais -> ToastService)
    toast/       ToastService + ToastContainerComponent
    models/
  shared/components/   button, card, stat-card, page-header, data-table, confirm-dialog
  features/
    auth/        tela de login
    layout/      shell (menu lateral por perfil + barra superior)
    inicio/      painel inicial
    usuarios/    gestão de usuários (somente ADMIN)
```

## Convenções
- Rotas administrativas: `canActivate: [roleGuard], data: { roles: ['ROLE_ADMIN', ...] }`.
- Para tratar um erro HTTP manualmente sem toast: `context: new HttpContext().set(SILENCIAR_ERRO, true)`.
- Cor de destaque: `brand-*` (amber) no Tailwind; superfícies: `surface`, `surface-base`, `surface-raised`, `surface-border`.
