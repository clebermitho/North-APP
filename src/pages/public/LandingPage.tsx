import { Link } from 'react-router-dom'
import {
  ArrowRight, BellRing, ChartLine, Dumbbell, HeartPulse, ListOrdered, MessagesSquare, ShieldCheck, Smartphone, TrendingUp, UtensilsCrossed,
} from 'lucide-react'
import { BrandMark } from '../../components/AppShell'
import './public.css'

const FEATURES = [
  { icon: ListOrdered, title: 'Treino em fila, não em calendário', text: 'Perdeu a segunda? Sem culpa: o app mostra o próximo treino da fila. Constância sem compensar nada.' },
  { icon: TrendingUp, title: 'Progressão automática', text: 'Você vê a carga e as repetições da última vez. Bateu o topo da faixa? O app sugere subir o peso.' },
  { icon: UtensilsCrossed, title: 'Dieta em 1 toque', text: 'Suas refeições salvas viram botões. Um toque registra tudo, com calorias e proteína somadas.' },
  { icon: ChartLine, title: 'Calorias que se ajustam', text: 'A cada 2 semanas o app olha seu peso e sugere ajustar as calorias para você seguir no ritmo certo.' },
  { icon: BellRing, title: 'Timer de descanso', text: 'Marcou a série, o descanso começa. O celular vibra quando é hora da próxima.' },
  { icon: Smartphone, title: 'Instala como app', text: 'Funciona no Android e no iPhone direto do navegador, sem loja e sem ocupar espaço.' },
]

const FAQ = [
  { q: 'É de graça?', a: 'Sim. A avaliação, o plano e o app são gratuitos.' },
  { q: 'Preciso criar conta para fazer a avaliação?', a: 'Não. Você faz a avaliação inteira e vê o seu plano antes. A conta só é pedida no final, para salvar o plano e usar o app.' },
  { q: 'Quem monta o plano?', a: 'Um sistema baseado em diretrizes de treinamento de força e nutrição esportiva: fórmula de Mifflin-St Jeor para o gasto calórico, faixas de proteína por objetivo, divisões de treino por frequência e triagem de saúde PAR-Q+. Cada resposta muda o plano.' },
  { q: 'Substitui um médico ou personal?', a: 'Não. O North é uma ferramenta de organização e orientação geral. Se a triagem indicar algum risco, recomendamos avaliação médica antes de começar.' },
  { q: 'Treino em casa funciona?', a: 'Sim. Escolhendo “em casa”, com ou sem halteres, o plano usa só exercícios possíveis no seu espaço.' },
  { q: 'E os meus dados?', a: 'Ficam protegidos e só você acessa. Dados de saúde só são guardados com a sua autorização, e você pode excluir a conta e tudo o que ela tem a qualquer momento.' },
]

export function LandingPage() {
  return (
    <div className="landing">
      <nav className="land-nav">
        <div className="land-wrap row-between">
          <Link to="/" className="brand-inline"><span className="brand-dot"><BrandMark /></span>North</Link>
          <div className="row" style={{ gap: 6 }}>
            <Link to="/entrar" className="btn btn-ghost btn-sm">Entrar</Link>
            <Link to="/avaliacao" className="btn btn-primary btn-sm">Começar</Link>
          </div>
        </div>
      </nav>

      <header className="land-hero">
        <div className="land-wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Avaliação gratuita · 3 minutos</p>
            <h1>Seu treino e sua dieta, montados numa conversa.</h1>
            <p className="lead">
              Responda como se estivesse falando com um treinador no WhatsApp. No fim, você recebe um plano de treino e metas
              de alimentação feitos para o seu corpo, a sua rotina e o seu objetivo, e um app que acompanha tudo com você.
            </p>
            <div className="row wrap" style={{ gap: 10 }}>
              <Link to="/avaliacao" className="btn btn-primary btn-lg">Fazer minha avaliação <ArrowRight /></Link>
              <a href="#como-funciona" className="btn btn-lg">Como funciona</a>
            </div>
            <ul className="hero-proof">
              <li><MessagesSquare size={16} /> Sem cadastro para começar</li>
              <li><HeartPulse size={16} /> Triagem de saúde PAR-Q+</li>
              <li><Dumbbell size={16} /> Academia ou casa</li>
            </ul>
          </div>
          <ChatPreview />
        </div>
      </header>

      <section id="como-funciona" className="land-section">
        <div className="land-wrap">
          <p className="eyebrow">Como funciona</p>
          <h2 className="land-h2">Do “por onde eu começo?” ao primeiro treino em minutos</h2>
          <ol className="steps">
            <li>
              <span className="step-n">1</span>
              <h3>Converse com a Nora</h3>
              <p>Objetivo, rotina, experiência, onde você treina, dores e lesões. Perguntas rápidas, com botões, que se adaptam ao que você responde.</p>
            </li>
            <li>
              <span className="step-n">2</span>
              <h3>Receba seu plano</h3>
              <p>Divisão de treino, exercícios com séries e repetições, calorias, proteína e água. Tudo explicado, antes de pedir qualquer cadastro.</p>
            </li>
            <li>
              <span className="step-n">3</span>
              <h3>Treine com o app</h3>
              <p>Crie a conta e o plano já está lá. O app mostra o treino do dia, registra suas séries e ajusta tudo com o tempo.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="land-section alt">
        <div className="land-wrap">
          <p className="eyebrow">O app</p>
          <h2 className="land-h2">Feito para você não parar</h2>
          <div className="feature-grid">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="feature">
                <span className="feature-icon"><Icon size={20} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="land-section">
        <div className="land-wrap safety">
          <span className="feature-icon big"><ShieldCheck size={26} /></span>
          <div>
            <h2 className="land-h2" style={{ marginTop: 0 }}>Segurança em primeiro lugar</h2>
            <p className="muted">
              A avaliação inclui as perguntas do PAR-Q+, o questionário internacional de prontidão para atividade física. Relatou dor
              no joelho? Saem os exercícios que forçam o joelho. Algum sinal de alerta? O plano fica no modo conservador e recomendamos
              avaliação médica antes de começar.
            </p>
          </div>
        </div>
      </section>

      <section className="land-section alt">
        <div className="land-wrap faq-wrap">
          <div>
            <p className="eyebrow">Dúvidas</p>
            <h2 className="land-h2">Perguntas frequentes</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="land-cta">
        <div className="land-wrap center stack" style={{ alignItems: 'center' }}>
          <h2 className="land-h2" style={{ maxWidth: 640 }}>Pronto para começar do jeito certo?</h2>
          <p className="muted" style={{ maxWidth: 520 }}>Três minutos de conversa, um plano feito para você e um app que te acompanha em cada treino.</p>
          <Link to="/avaliacao" className="btn btn-primary btn-lg">Fazer minha avaliação grátis <ArrowRight /></Link>
        </div>
      </section>

      <footer className="land-footer">
        <div className="land-wrap row-between wrap" style={{ gap: 12 }}>
          <span className="brand-inline small"><span className="brand-dot sm"><BrandMark /></span>North</span>
          <span className="tiny faint" style={{ maxWidth: 560 }}>
            O North oferece orientação geral e não substitui avaliação médica, nutricional ou de profissional de educação física.
          </span>
          <Link to="/privacidade" className="tiny muted">Privacidade</Link>
        </div>
      </footer>
    </div>
  )
}

/** Prévia ilustrativa da conversa (estática). */
function ChatPreview() {
  return (
    <div className="hero-phone" aria-label="Exemplo da conversa de avaliação">
      <div className="hero-phone-screen">
        <div className="mini-head">
          <span className="chat-avatar sm" aria-hidden="true">N</span>
          <div><div className="small bold">Nora · Avaliação North</div><div className="tiny muted">online</div></div>
        </div>
        <div className="mini-body">
          <div className="bubble bot">Qual é o seu principal objetivo agora?</div>
          <div className="bubble me">Ganhar massa muscular</div>
          <div className="bubble bot">Quantos dias por semana você consegue treinar de verdade?</div>
          <div className="bubble me">4 dias</div>
          <div className="bubble bot">Tem algum problema em articulações que pode piorar com exercício?</div>
          <div className="bubble me">Sim, joelho</div>
          <div className="bubble bot">Entendi. Vou trocar os exercícios que forçam o joelho por alternativas seguras. 👍</div>
          <div className="mini-plan">
            <div className="tiny muted">Seu plano</div>
            <div className="row-between"><b>Superior / Inferior</b><span className="badge accent">4x</span></div>
            <div className="row" style={{ gap: 6 }}>
              <span className="badge">3.050 kcal</span><span className="badge protein">150 g proteína</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
