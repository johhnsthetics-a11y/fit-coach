# Auditoria iOS - 2026-12-03

Branch: release/ios54-review-compliance-20261203.

## Bloqueadores encontrados

- Faltava PrivacyInfo.xcprivacy proprio do App. Os arquivos existentes eram dos
  frameworks Capacitor/CapacitorCordova, nao do target App. Criado e adicionado ao
  PBXResourcesBuildPhase do App, nao a Sources nem apenas ao grupo do navegador.
- Faltava NSPhotoLibraryUsageDescription. Adicionada a justificativa de escolha
  de imagens para perfil, refeicoes, check-ins e conversas. Camera e microfone
  mantem as justificativas existentes.
- A build 1.0 (54) anterior ja foi enviada no run 47138777247, commit 596a3c6.
  Aquele binario nao contem estas correcoes. Reenvio desse numero foi bloqueado
  no workflow; o proximo upload precisa de numero novo, autorizado pelo dono.

## Manifesto

Declara dados ligados a conta para funcionalidade, sem rastreamento publicitario:

- Nome, e-mail, telefone e ID de usuario: cadastro e acompanhamento em supabaseApi.js.
- Saude, fitness e outros conteudos: anamnese, avaliacoes, treinos e dieta.
- Mensagens, fotos/videos e audio: conversas, perfil, refeicoes e check-ins.
- ID de dispositivo: registro de token push em registerRemoteChatPushDevice.
- Historico de compras: transacoes e assinatura reconciliadas com StoreKit.
- Dados de pagamento: chave Pix configurada pelo profissional (pix_key).
- Outros dados financeiros: faturas e recebimentos do acompanhamento.
- Interacoes: eventos de uso; funcionalidade e analise de produto.

NSPrivacyAccessedAPITypes foi omitido conforme TN3181: nao foi identificado uso direto das APIs
de motivo obrigatorio no codigo nativo proprio. Os manifestos fornecidos pelas
dependencias devem permanecer no bundle. Nao se acrescentou CA92.1 sem uso
comprovado de UserDefaults. A declaracao deve ser conciliada com os formularios
de privacidade do App Store Connect; esses formularios nao foram acessados nem
alterados nesta auditoria.

Referencia oficial: https://developer.apple.com/documentation/bundleresources/adding-a-privacy-manifest-to-your-app-or-third-party-sdk
Validacao de chaves: https://developer.apple.com/documentation/technotes/tn3181-debugging-invalid-privacy-manifest

## Provas automatizadas

- pnpm typecheck: exit 0. Este script e uma verificacao leve por contratos e
  arquivos, nao uma compilacao TypeScript completa. Saida integral salva.
- pnpm test: 554 testes aprovados, zero falhas. Saida integral salva.
- pnpm build:ios: exit 0. Saida integral salva, incluindo avisos de tamanho
  de chunk e Browserslist desatualizado, que nao interromperam o build.
- scripts/ios-dist-audit.mjs: busca sem distinguir maiusculas/minusculas em
  todos os 29 arquivos de dist-ios (nao apenas assets/*.js), zero ocorrencias de
  pagamento.coachfitpro, cartpanda, lastlink, preview=vendas e Admin Master.
- Testes adicionais de recursos/permissoes e busca integral: 6 aprovados.
- scripts/ios-privacy-audit.py: plistlib valida XML/plist. No macOS, plutil le o
  projeto e verifica a ligacao real do arquivo ao target App. Com --bundle, exige
  manifesto identico ao fonte na raiz de App.app, permissao de fotos/camera/audio
  no Info.plist compilado e plataforma iPhoneOS, nao simulador.
- O workflow verify agora gera um archive de dispositivo SEM assinatura e SEM
  upload, e aplica as checagens ao conteudo real de Products/Applications/App.app.
  Isto nao e um IPA instalavel em aparelho. O resultado remoto fica no run/log.

## Validacao fisica pendente - nao substituir por simulacao

Registrar commit/build, aparelho, iOS/iPadOS, data, resultado e evidencia para:

| Cenario | Estado |
| --- | --- |
| Camera: permitir, tirar foto, salvar, cancelar e negar permissao | Pendente |
| Galeria: selecionar imagem, acesso limitado, cancelar e negar | Pendente |
| Demo: entrada publica, planos visiveis, compras bloqueadas, saida sem misturar dados | Pendente |
| Compra sandbox: conta sem acesso, sheet Apple, sucesso e acesso verificado | Pendente |
| Cancelamento: cancelar compra sem liberar acesso; cancelar renovacao preservando periodo valido | Pendente |
| Restauracao: compra da conta correta e ausencia de compra ativa | Pendente |
| Troca de conta: sem transferir acesso ou dados para outro usuario | Pendente |

Nao foi executado nenhum desses cenarios em aparelho fisico nesta auditoria.
Testes de navegador e archive bem-sucedido nao comprovam esses comportamentos.
Nao disparar testflight novamente antes da validacao fisica e de um numero novo.
