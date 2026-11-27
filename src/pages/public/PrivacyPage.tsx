import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import './public.css'

export function PrivacyPage() {
  return (
    <div className="landing">
      <div className="land-wrap prose">
        <Link to="/" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}><ArrowLeft size={16} /> Voltar</Link>
        <h1 className="land-h2">Termos de uso e privacidade</h1>
        <p className="muted small">Última atualização: novembro de 2026</p>

        <h2>O que é o North</h2>
        <p>
          O North é um aplicativo de organização de treino e alimentação. O plano gerado pela avaliação é uma orientação geral,
          calculada a partir das suas respostas, e não substitui consulta médica, nutricional ou o acompanhamento de um
          profissional de educação física. Se você tiver alguma condição de saúde, procure um profissional antes de começar.
        </p>

        <h2>Quais dados guardamos</h2>
        <ul>
          <li>Conta: nome e e-mail.</li>
          <li>Avaliação: respostas da conversa, incluindo a triagem de saúde (PAR-Q+), peso, altura e idade.</li>
          <li>Uso do app: treinos, séries, refeições, água e pesagens que você registrar.</li>
        </ul>

        <h2>Dados de saúde (LGPD, art. 11)</h2>
        <p>
          Respostas sobre saúde, peso e medidas são dados pessoais sensíveis. Só guardamos esses dados com o seu consentimento
          específico, dado no momento do cadastro, e apenas para montar e ajustar o seu plano. Não vendemos nem compartilhamos
          esses dados com terceiros.
        </p>

        <h2>Seus direitos</h2>
        <p>
          Você pode ver e corrigir seus dados no app a qualquer momento. Em Ajustes → Excluir minha conta, você apaga a conta e
          todos os dados associados de forma definitiva. Ao refazer a avaliação, a anterior fica no seu histórico até você excluir a conta.
        </p>

        <h2>Segurança</h2>
        <p>
          Os dados ficam em banco de dados com controle de acesso por usuário: cada pessoa só consegue ler e alterar os próprios
          registros. A comunicação é sempre criptografada (HTTPS).
        </p>
      </div>
    </div>
  )
}
