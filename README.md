# North

App pessoal (PWA) para manter a constância: treino em fila, dieta com registro em 1 toque, água, peso semanal com ajuste automático de calorias.

**Stack:** React 19 + TypeScript + Vite · Supabase (Postgres, Auth, RLS) · TanStack Query · PWA (vite-plugin-pwa) · Vercel

## Para novos usuários

- **Landing page** com a proposta do app.
- **Avaliação em conversa** (estilo WhatsApp, sem precisar de conta): objetivo, dados corporais, rotina, experiência,
  dias e tempo disponíveis, local de treino, prioridades, triagem de saúde PAR-Q+, dores/lesões, sono e alimentação.
  As perguntas se adaptam às respostas.
- **Plano gerado na hora**: divisão de treino por frequência, exercícios filtrados por local e dores, séries/reps por
  objetivo e experiência, calorias (Mifflin-St Jeor), proteína, água e refeições, com alertas de saúde quando preciso.
- **Cadastro no final**, com consentimento específico para dados de saúde (LGPD), já vinculado ao plano.
- Refazer avaliação, esqueci minha senha e excluir conta em Ajustes.

## Funcionalidades (Fase 1)

- **Hoje**: próximo treino da fila, kcal/proteína vs. meta, próxima refeição, refeições salvas com 1 toque (com "Desfazer"), água, lembrete de pesagem e sugestão de ajuste de kcal.
- **Treino**
  - Fila Sup A → Inf A → Sup B → Inf B: o próximo é sempre o seguinte ao último concluído. Treino perdido não é compensado.
  - Registro de séries com steppers (carga/reps), carga e reps da última vez, sugestão "Subir para X kg" quando todas as séries fecharam no topo da faixa.
  - Timer de descanso automático (vibra no fim, sobrevive a recarregar a página).
  - Fase de adaptação (2 primeiras semanas: 3 reps sobrando).
  - Programa editável como app de academia: criar/renomear/reordenar/pausar treinos; exercícios, séries, faixa de reps e descanso por treino; biblioteca de exercícios com histórico e gráfico de força (1RM estimado).
- **Dieta**: alimentos (base TACO, editáveis, com preço para custo/1.000 kcal), refeições salvas, registro avulso por gramas/porções, histórico por dia.
- **Peso**: pesagem semanal, gráfico, variação semanal e a regra: *se não subir ≥ 0,25 kg em 2 semanas → sugerir +200 kcal* (com 1 toque para aplicar; o histórico de ajustes fica salvo).

Ao criar a conta, o banco semeia automaticamente o programa de treino, ~40 exercícios, ~20 alimentos baratos e 5 refeições salvas (~3.300 kcal / ~200 g proteína).

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha com URL e chave publicável do Supabase
npm run dev
```

Com Docker, dá para subir um Supabase local (as migrations são aplicadas automaticamente):

```bash
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta,mailpit,realtime,storage-api
```

Testes de lógica (fila, progressão, regra do peso, nutrição):

```bash
npm test
```

## Banco de dados

As migrations ficam em `supabase/migrations/`. Todas as tabelas têm `user_id` e RLS "cada usuário só vê as próprias linhas". Para aplicar num projeto remoto:

```bash
npx supabase link --project-ref SEU_REF
npx supabase db push
```

## Deploy (Vercel)

1. Importar o repositório na Vercel (framework: Vite, detectado automaticamente).
2. Variáveis de ambiente: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. No Supabase → Authentication → URL Configuration: colocar a URL da Vercel em **Site URL** e **Redirect URLs**.
4. Depois de criar sua conta, desative novos cadastros (Authentication → Sign In / Providers → "Allow new users to sign up").

## Estrutura

```
src/
  lib/logic/      regras de negócio puras + testes (fila, progressão, peso, nutrição)
  hooks/          acesso a dados (React Query + Supabase)
  components/     UI reutilizável (Sheet, Stepper, gráfico, seletores)
  pages/          telas (Hoje, Treino, Dieta, Peso, Ajustes)
supabase/migrations/  schema, RLS, funções e dados iniciais
```
