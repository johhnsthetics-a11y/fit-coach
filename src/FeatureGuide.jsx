import { useMemo, useState } from 'react'

// Inventário público das funções do app. Esta tela fica disponível para todos
// os usuários (não é uma rota secreta) e existe para deixar explícito o que o
// produto faz, onde cada função vive e como a assinatura funciona. Ela também
// serve de referência direta para a revisão da App Store.
//
// Toda função listada aqui abre a tela correspondente com a mesma conta usada
// para navegar no app. Não existe item desabilitado nem função exclusiva de um
// tipo de conta: o que aparece no guia é o que o usuário pode abrir.

export const FEATURE_INVENTORY = [
  {
    view: 'visao',
    area: 'Visão geral',
    title: 'Painel do dia',
    description: 'Resumo de alunos ativos, constância, check-ins abertos, agenda, alertas e receita.',
    audience: 'Profissional',
  },
  {
    view: 'agenda',
    area: 'Agenda',
    title: 'Compromissos e avaliações',
    description: 'Criação de compromissos, confirmação, conclusão e cancelamento, com histórico por aluno.',
    audience: 'Profissional',
  },
  {
    view: 'alunos',
    area: 'Alunos',
    title: 'Fichas e acompanhamento',
    description: 'Cadastro, busca, filtros, plano contratado, anamnese, evolução e acesso do aluno.',
    audience: 'Profissional',
  },
  {
    view: 'avaliacoes',
    area: 'Avaliações',
    title: 'Medidas e composição corporal',
    description: 'Registro de peso, medidas, gordura corporal e parecer, com gráfico de evolução.',
    audience: 'Profissional',
  },
  {
    view: 'treinos',
    area: 'Treinos',
    title: 'Prescrição de treino',
    description: 'Biblioteca de exercícios, criação de treinos por dia, séries, repetições, carga e descanso.',
    audience: 'Profissional',
  },
  {
    view: 'nutricao',
    area: 'Nutrição',
    title: 'Plano alimentar',
    description: 'Refeições, alimentos, macros, metas calóricas e orientações por aluno.',
    audience: 'Profissional',
  },
  {
    view: 'checkins',
    area: 'Check-ins',
    title: 'Revisão de retornos',
    description: 'Fila de check-ins, dados de peso, sono, humor e observações, com marcação de revisão.',
    audience: 'Profissional',
  },
  {
    view: 'pagamentos',
    area: 'Recebimentos',
    title: 'Mensalidades',
    description: 'Faturas, vencimentos, status de pagamento, cobranças e histórico financeiro.',
    audience: 'Profissional',
  },
  {
    view: 'notificacoes',
    area: 'Notificações',
    title: 'Alertas operacionais',
    description: 'Central de avisos de check-ins, pagamentos, treinos concluídos e mensagens.',
    audience: 'Profissional',
  },
  {
    view: 'mensagens',
    area: 'Mensagens',
    title: 'Chat com o aluno',
    description: 'Conversas por aluno, modelos de resposta, envio de texto e anexos.',
    audience: 'Profissional e aluno',
  },
  {
    view: 'aluno-app',
    area: 'Área do aluno',
    title: 'Portal do aluno',
    description: 'Prévia do aplicativo do aluno: treino do dia, dieta, água, check-in, progresso e mensagens.',
    audience: 'Aluno',
  },
  {
    view: 'equipe',
    area: 'Equipe',
    title: 'Colaboração profissional',
    description: 'Convites para treinadores e nutricionistas, permissões por área e pacientes delegados.',
    audience: 'Profissional',
  },
  {
    view: 'configuracoes',
    area: 'Gerenciamento',
    title: 'Marca, planos e privacidade',
    description: 'Identidade da consultoria, planos de cobrança, exportação de dados e exclusão de conta.',
    audience: 'Profissional',
  },
  {
    view: 'assinatura',
    area: 'Assinatura',
    title: 'Plano do profissional',
    description: 'Status do plano, ciclo, renovação, restauração de compras e termos.',
    audience: 'Profissional',
  },
]

const REVIEW_STEPS = [
  {
    title: 'Entrar na conta',
    text: 'Use o e-mail e a senha da conta profissional. O app abre direto no painel, sem tela intermediária.',
  },
  {
    title: 'Percorrer o painel',
    text: 'Abra Visão geral, Agenda, Alunos, Treinos e Nutrição. Todas as telas usam os mesmos componentes da conta paga.',
  },
  {
    title: 'Abrir uma ficha de aluno',
    text: 'Em Alunos, toque em um nome para ver plano, anamnese, treinos, check-ins e financeiro.',
  },
  {
    title: 'Testar o portal do aluno',
    text: 'No menu, abra “Área do aluno”. É a experiência que o aluno recebe, com treino, dieta, água e check-in.',
  },
  {
    title: 'Conferir a assinatura',
    text: 'Abra “Minha assinatura” para consultar os ciclos, preços e termos da App Store, com compra e restauração.',
  },
]

function audienceTone(audience = '') {
  if (audience.includes('Aluno')) return 'border-sky-300/30 bg-sky-300/10 text-sky-100'
  return 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100'
}

export default function FeatureGuide({ onOpenView, onOpenLegal }) {
  const [query, setQuery] = useState('')
  const features = useMemo(() => {
    const term = query.trim().toLowerCase()
    return FEATURE_INVENTORY.filter((feature) => {
      if (!term) return true
      return `${feature.area} ${feature.title} ${feature.description}`.toLowerCase().includes(term)
    })
  }, [query])
  const visibleFeatureCount = FEATURE_INVENTORY.length

  return (
    <div className="feature-guide grid min-w-0 gap-4 lg:gap-6">
      <section className="overflow-hidden rounded-2xl border border-emerald-300/25 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.20),transparent_45%),linear-gradient(145deg,rgba(11,18,20,0.98),rgba(4,7,9,0.98))] p-5 shadow-2xl shadow-black/25 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-200">Transparência do produto</p>
            <h2 className="mt-3 text-2xl font-black leading-tight text-white sm:text-3xl">Guia do app</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">
              Consulte as áreas do Coach Fit Pro e abra qualquer uma delas direto desta tela.
              Todas usam a mesma conta e os mesmos componentes do aplicativo.
            </p>
          </div>
          <span className="w-fit shrink-0 rounded-full border border-emerald-300/40 bg-emerald-300/12 px-4 py-2 text-xs font-black uppercase text-emerald-100">
            Acesso completo
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-black uppercase text-zinc-400">Funções visíveis</p>
            <p className="mt-2 text-3xl font-black text-white">{visibleFeatureCount}</p>
            <p className="mt-1 text-xs leading-5 text-zinc-400">todas navegáveis nesta tela</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-black uppercase text-zinc-400">Acesso</p>
            <p className="mt-2 text-3xl font-black text-white">Único</p>
            <p className="mt-1 text-xs leading-5 text-zinc-400">sem modo alternativo ou conta especial</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-black uppercase text-zinc-400">Cobrança digital</p>
            <p className="mt-2 text-3xl font-black text-white">App Store</p>
            <p className="mt-1 text-xs leading-5 text-zinc-400">com restauração de compras e termos</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950/70 p-5 shadow-xl shadow-black/20">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-200">Roteiro de 3 minutos</p>
            <h3 className="mt-2 text-xl font-black text-white">Como avaliar o produto inteiro</h3>
          </div>
          <p className="text-xs font-bold text-zinc-500">5 passos · uma única conta</p>
        </div>
        <ol className="mt-4 grid gap-3 lg:grid-cols-5">
          {REVIEW_STEPS.map((step, index) => (
            <li key={step.title} className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-300 text-sm font-black text-zinc-950">{index + 1}</span>
              <p className="mt-3 text-sm font-black text-white">{step.title}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 shadow-xl shadow-black/20 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-200">Mapa de funcionalidades</p>
            <h3 className="mt-2 text-xl font-black text-white">Tudo o que o app faz</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 text-xs font-bold text-zinc-300">
              <span className="sr-only">Buscar funcionalidade</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar função"
                className="min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
              />
            </label>
          </div>
        </div>

        <div className="mt-4 grid gap-2">
          {features.map((feature) => (
            <article key={feature.view} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-black text-white">{feature.area}</h4>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${audienceTone(feature.audience)}`}>
                    {feature.audience}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-zinc-200">{feature.title}</p>
                <p className="mt-1 text-xs leading-5 text-zinc-400">{feature.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenView?.(feature.view)}
                className="shrink-0 self-start rounded-xl border border-emerald-300/30 bg-emerald-300/10 px-4 py-2 text-xs font-black text-emerald-100 transition hover:bg-emerald-300/15 sm:self-auto"
              >
                Abrir tela
              </button>
            </article>
          ))}
          {features.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-400">Nenhuma função encontrada para esta busca.</p>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-zinc-950/70 p-5 shadow-xl shadow-black/20">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-200">Assinatura</p>
          <h3 className="mt-2 text-xl font-black text-white">Como a cobrança funciona</h3>
          <div className="mt-3 grid gap-2 text-sm leading-6 text-zinc-300">
            <p>O plano Pro é uma assinatura digital cobrada pela App Store no iPhone e no iPad. O preço, o período e a renovação aparecem na tela antes da confirmação.</p>
            <p>A renovação é automática até o cancelamento em Ajustes &gt; Apple ID &gt; Assinaturas. O botão “Restaurar compras” reaplica um plano já adquirido.</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => onOpenView?.('assinatura')} className="rounded-xl bg-emerald-300 px-4 py-2 text-xs font-black text-zinc-950">Ver planos</button>
            <button type="button" onClick={() => onOpenLegal?.('terms')} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-black text-zinc-200">Termos de uso</button>
            <button type="button" onClick={() => onOpenLegal?.('privacy')} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-black text-zinc-200">Privacidade</button>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-zinc-950/70 p-5 shadow-xl shadow-black/20">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-200">Privacidade e suporte</p>
          <h3 className="mt-2 text-xl font-black text-white">Dados, conta e contato</h3>
          <div className="mt-3 grid gap-2 text-sm leading-6 text-zinc-300">
            <p>Os dados são protegidos por autenticação e políticas de acesso por profissional e aluno.</p>
            <p>A exclusão de conta fica em Gerenciamento, com confirmação por escrito. Dúvidas: <span className="font-bold text-emerald-100">suporte@coachfitpro.com.br</span>.</p>
          </div>
        </section>
      </div>
    </div>
  )
}
