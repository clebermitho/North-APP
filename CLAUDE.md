# App Evolução — contexto do projeto

## Visão
App pessoal do Cleber (23 anos, Brasil) para organizar a rotina e manter constância:
treino, dieta, estoque de comida, finanças, metas, fotos de progresso e agenda.
É de uso individual, mas deve ter qualidade e acabamento profissionais.
Prioridade máxima: **constância**. Registrar tem que ser rápido (poucos toques).

## Stack
- React + TypeScript + Vite, como **PWA** instalável no celular (mobile-first)
- Supabase: banco, auth, storage (fotos) e edge functions
- Notificações push para os alertas (refeições, treino, estoque baixo, orçamento)
- Idioma da interface: português (pt-BR); moeda BRL; unidades métricas

## Perfil e metas iniciais
- 2 m de altura, ~68 kg, metabolismo acelerado (difícil ganhar peso)
- Objetivo: hipertrofia, com treino pesado e curto
- Calorias: ~3.200 kcal/dia | Proteína: ~140 g/dia
- Refeições a cada ~3 h
- Regra de ajuste: pesagem semanal (mesmo dia, em jejum). Se o peso não subir
  ≥0,25 kg em 2 semanas → sugerir +200 kcal na meta
- Orçamento apertado: o app deve priorizar alimentos de bom custo por kcal e por g de proteína

## Treino
- 4x/semana, Superior/Inferior: Sup A → Inf A → Sup B → Inf B
- 5–6 exercícios por treino, 2–3 séries válidas, 6–10 reps, 1–2 reps "sobrando"
- Progressão: fechou todas as séries no topo da faixa → sugerir aumento de carga
- Mostrar a carga e as reps da última vez em cada exercício
- **Sistema de fila (regra central):** os treinos seguem uma ordem, não um dia fixo
  da semana. Treino perdido não é compensado nem dobrado; o próximo treino da fila
  é feito no próximo dia disponível
- Primeiras 2 semanas: fase de adaptação (cargas leves, 3 reps sobrando)

## Fases
**Fase 1 — MVP**
- Tela "Hoje": próximo treino da fila, refeições do dia (kcal/proteína vs meta), água
- Registro de treino (séries, carga, reps, histórico)
- Registro de refeições (alimentos e refeições salvas, registro com 1 toque)
- Peso semanal com gráfico

**Fase 2 — Estoque e finanças**
- Leitura da NFC-e pelo QR Code (a URL da SEFAZ traz itens, quantidades e preços);
  provavelmente requer uma edge function por causa do CORS. Fallback: foto da
  nota → extração dos itens por IA
- Estoque de comida, com quantos dias dura seguindo a dieta
- Custo por 1.000 kcal / por g de proteína; previsão de gasto mensal com reserva
- Controle financeiro: categorias, orçamento mensal e alertas

**Fase 3 — Vida**
- Metas com prazo e status; fotos de progresso
- Agenda
- Contador de hábitos (dias seguidos)

## Como trabalhar comigo
- Explique a estratégia e o porquê antes de implementar
- Entregas iterativas e pequenas, cada uma com um passo de validação
- Prefira edições cirúrgicas a reescrever arquivos inteiros
- Sou autodidata (JS, HTML/CSS, Python; React/TS/Supabase em nível de colaboração):
  explique decisões técnicas não óbvias de forma direta

## Produto (multiusuário)
- Landing pública (`/`) → avaliação em formato de conversa (`/avaliacao`, sem conta) →
  plano gerado no cliente (`src/lib/assessment/plan.ts`) → cadastro com o plano no
  `user_metadata`; o gatilho `private.handle_new_user` aplica o plano e limpa o metadata.
- Quem já tem conta refaz em Ajustes → `rpc('apply_my_plan')`. Exclusão: `rpc('delete_my_account')`.
- Calibração: `plan.test.ts` garante que o perfil do Cleber gera ~3.200 kcal, ~140 g de
  proteína, Sup/Inf 4x, 2–3 séries de 6–10 reps e 2 semanas de adaptação.
- Regra do peso depende do objetivo (`directionFor`): ganho (+200 kcal), perda (−150), manter (±150).
- Tema Névoa (lavanda), escuro/claro/automático em Ajustes (`src/lib/theme.ts`).

## Estado atual
- **Fase 1 implementada** (ver README): Hoje, Treino (fila, sessão, progressão, timer,
  editor de programa, biblioteca de exercícios), Dieta (alimentos, refeições salvas,
  registro), Água, Peso (gráfico + regra de ajuste de kcal), Ajustes.
- Schema já preparado para a Fase 2: `foods.price_brl` / `foods.package_g` e o cálculo
  de custo em `src/lib/logic/nutrition.ts` (`foodCost`).

## Arquitetura e convenções
- Regras de negócio puras em `src/lib/logic/*` com testes em vitest (`npm test`).
  Toda regra nova (ex.: duração do estoque) entra aqui primeiro, com teste.
- Dados via hooks em `src/hooks/*` (TanStack Query). Chaves: `['profile']`, `['templates']`,
  `['session', id]`, `['foodLogs', date]`, `['water', date]`, `['weights']`…
- Banco: migrations em `supabase/migrations/` (nunca editar uma migration já aplicada;
  criar outra). Toda tabela tem `user_id default auth.uid()` + policy "own rows".
  Funções `security definer` ficam no schema `private` (não exposto pela API).
- Datas de calendário sempre como `YYYY-MM-DD` no fuso local (`src/lib/dates.ts`),
  nunca `toISOString().slice(0,10)`.
- Registros de comida guardam uma "foto" dos macros (`food_logs`), para o histórico não
  mudar quando um alimento é editado.
- UI: tokens de cor em `src/styles.css`; componentes base em `src/components/ui.tsx`.
