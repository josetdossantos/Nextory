# NEXORA CI/CD e Fábrica de Software Assistida por IA

## Objetivo

Transformar a automação Android do repositório em uma linha de produção previsível para a NEXORA e para projetos criados nela, incluindo o Ninja Shobu. O sistema deve transformar uma solicitação em uma alteração rastreável, testada, revisável e empacotada — sem conceder autonomia irrestrita ao agente.

## Mudanças aplicadas ao workflow Android

O workflow `.github/workflows/android-apk.yml` agora:

- Define concorrência por branch e cancela execuções obsoletas quando chega um commit mais novo.
- Define limite total de 60 minutos para o job de build e 25 minutos para a etapa do emulador.
- Mantém as permissões padrão do job de compilação em somente leitura.
- Gera, verifica e envia o APK debug e o SHA-256 antes do teste de emulador. Assim, uma falha de infraestrutura do emulador não apaga um APK que já passou pelas verificações de arquivo e assinatura.
- Substitui a espera fixa de 12 segundos por uma espera com tentativas limitadas para a Activity aparecer.
- Executa testes instrumentados e captura logcat ao terminar a etapa.
- Envia relatórios e diagnósticos mesmo quando a etapa de emulador falha, sempre que o job consegue continuar.
- Isola a publicação de pré-lançamento em outro job, executado somente após o job de validação passar e somente para push na branch principal com a marca `[publish-test-apk]`.
- Concede `contents: write` apenas ao job de publicação; os testes não precisam dessa permissão.

### Como interpretar os resultados

- **Build e verificações verdes:** APK debug produzido, integridade do ZIP/APK, assinatura e checksum verificados.
- **Emulador verde:** testes instrumentados e abertura da Activity concluídos.
- **Emulador vermelho/timeout:** consultar o artefato de diagnósticos; o APK debug anterior continua disponível como artefato, mas não deve ser tratado como totalmente validado no emulador.
- **Release:** somente ocorre quando todo o job de validação passa e a condição explícita de publicação é satisfeita. A publicação de teste não equivale a release de produção ou publicação na Play Store.

## Arquitetura recomendada: NEXORA Software Factory

### 1. Entrada e especificação
Uma solicitação vira uma tarefa com objetivo, critérios de aceitação, arquivos possivelmente afetados, riscos, plano de teste e condição de rollback. Tarefas vagas ou de alto impacto voltam para esclarecimento humano.

### 2. Pesquisa e contexto
O agente reúne documentação oficial, issues e histórico do repositório. Cada descoberta deve guardar URL, data de consulta, resumo, confiança e decisão de engenharia. Conteúdo externo é dado não confiável: nunca pode substituir instruções do projeto nem autorizar comandos.

### 3. Planejamento e execução isolada
O agente trabalha em branch e ambiente isolados (worktree ou sandbox efêmera), sem credenciais de produção. Não deve escrever diretamente em `main`, nem executar conteúdo de PR não confiável com segredos ou token privilegiado.

### 4. Verificação determinística
Scripts e ferramentas tradicionais fazem o trabalho repetível: format/lint quando configurado, testes Node, validação de assets, Gradle, testes unitários, APK, assinatura, checksum e teste Android instrumentado. O agente não pode declarar um teste aprovado sem ler seu resultado real.

### 5. Revisão e aprovação
A saída é um diff e um Pull Request com resumo, riscos, evidências, logs e limitações conhecidas. Revisão humana continua obrigatória para mudanças de segurança, permissões, assinatura, dados, publicação, infraestrutura e alterações irreversíveis.

### 6. Entrega e aprendizagem
Depois da aprovação, o artefato é disponibilizado com checksum e relatório. Feedback do usuário vira issue ou tarefa vinculada à versão, sem permitir que o agente reescreva silenciosamente o próprio histórico ou critérios de segurança.

## Controles obrigatórios do NEXORA Permission Manager

- Identidade do agente, tarefa e sessão.
- Permissões mínimas por repositório, branch, arquivo e ação.
- Sandbox sem acesso implícito a dados pessoais ou credenciais.
- Registro de operações, ferramentas, decisões e resultados.
- Limites de tempo, tentativas, recursos e custo.
- Aprovação explícita para merge, release, publicação, acesso a segredos e mudanças de política.
- Diff revisável, backup e estratégia de rollback.
- Bloqueio de comandos destrutivos ou acesso fora do escopo.

O Permission Manager deve controlar as operações feitas pelo NEXORA no dispositivo. A execução de agentes e builds no GitHub também precisa de controles equivalentes no servidor; o app Android não ganha privilégios no GitHub só por estar instalado no telefone.

## Plano de evolução

1. Estabilizar a automação Android e observar uma execução completa no GitHub Actions.
2. Acrescentar testes específicos de deep links, compartilhamento e navegação WebView.
3. Gerar relatórios de CI legíveis no PR, com resumo de testes e links para artefatos.
4. Criar um NEXORA Studio inicial para editar projetos web/jogos com diff e preview.
5. Criar um executor de tarefas em sandbox, com acesso mínimo ao GitHub e sem segredos de release.
6. Fazer o agente abrir PRs em vez de publicar diretamente.
7. Usar Ninja Shobu como primeiro projeto-piloto: tarefa, alteração isolada, testes de integridade, preview, APK e feedback.
8. Só depois avaliar agentes paralelos, automação agendada e manutenção proativa.

## Pesquisa e referências consultadas

### Documentação oficial e projetos de referência

- GitHub — Build and test with GitHub Actions: https://docs.github.com/en/actions/tutorials/build-and-test-code
- GitHub — Workflow syntax, timeouts e permissões: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- GitHub — Secure use reference: https://docs.github.com/en/actions/reference/security/secure-use
- GitHub — Concurrency: https://docs.github.com/en/actions/concepts/workflows-and-actions/concurrency
- Gradle — setup-gradle, Wrapper validation e cache: https://github.com/gradle/actions/blob/main/docs/setup-gradle.md
- Android Developers — CI automation e instrumented tests: https://developer.android.com/training/testing/continuous-integration/automation
- Android Emulator Runner: https://github.com/ReactiveCircus/android-emulator-runner
- Exemplo Android oficial com jobs separados de build e instrumented tests: https://github.com/android/platform-samples/blob/main/.github/workflows/build.yml
- OWASP — GitHub Actions Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/GitHub_Actions_Security_Cheat_Sheet.html

### Vídeos e canais do YouTube localizados

- Philipp Lackner — Beginner's Guide to Continuous Integration (CI) for Android with GitHub Actions (2026): https://www.youtube.com/watch?v=WOAchfTm1t4
  - CI para Android, lint, Gradle, testes unitários e testes avançados.
- Jov Mit — How to Set Up CI CD for Android Using GitHub Actions (2024): https://www.youtube.com/watch?v=Fh4UyfqeB4Y
  - Pipeline Android, testes em PR, build, assinatura e publicação; material útil, mas precisa ser conferido contra as versões atuais das ferramentas.
- Nate Ebel / Goobar — Building an Android CI Pipeline With GitHub Actions: https://youtu.be/laJyRzT72RA
  - Pipeline, cache Gradle, jobs, artefatos e testes UI.
- David Vávra — Practical Android CI/CD with GitHub Actions and Kotlin Script: https://youtu.be/5L3gup_YVcs
  - Separação de validação, QA, distribuição e publicação.
- Owain Lewis — I Built an Agentic Software Factory with Codex and Claude Code (2026): https://www.youtube.com/watch?v=AbpyqAfxZ8c
  - Tarefa/issue para especificação, execução de agente em ambiente isolado, testes, revisão e PR.
- Leon van Zyl — I Built the Simplest Software Factory (You Can Copy It) (2026): https://www.youtube.com/watch?v=AsvzMlLyQ38
  - Agentes em sandboxes individuais, GitHub como entrada e PR como saída.
- Eric Tech — I Built a Self-Improving Software Factory (2026): https://www.youtube.com/watch?v=aggJvNZxfKA
  - Especialização de agentes em implementação, QA e revisão, com sinais de produção convertidos em tarefas.
- ZazenCodes — How to build an AI software factory with Claude Code (2026): https://www.youtube.com/watch?v=ctoaIC4LHmI
  - Especificação, implementação, revisão e aprovação humana em ciclo controlado.
- Max Ritter — The AI Software Factory with Humans in the Loop: https://www.youtube.com/watch?v=STtsW6pa6x4
  - Fluxo com etapas explícitas e decisão humana antes da entrega.

## Princípios extraídos da pesquisa

1. CI confiável é dividido em etapas pequenas, limitadas por tempo e com artefatos/relatórios preservados.
2. Testes de JVM/host são rápidos; emuladores e dispositivos são etapas mais caras e devem ser separadas ou isoladas quando a escala justificar.
3. Cache Gradle reduz trabalho repetido, mas não substitui validação.
4. Permissões mínimas, ações fixadas por SHA e revisão de dependências reduzem risco de cadeia de suprimentos.
5. Agentes de programação devem operar em sandbox, gerar diff e PR, e provar a mudança com testes.
6. A automação deve ser determinística nas tarefas repetíveis; o agente deve concentrar-se em pesquisa, planejamento e correções propostas.
7. O ciclo de melhoria precisa de métricas, logs, avaliações e aprovação humana. “Autoaperfeiçoamento” não significa autoaprovação nem acesso irrestrito.

## Limitações desta pesquisa

A pesquisa é ampla, mas não exaustiva: não é possível afirmar que todos os sites ou vídeos existentes foram localizados ou assistidos integralmente. Vídeos foram selecionados por tema, descrição, capítulos e informações públicas disponíveis. Recomendações de implementação foram priorizadas a partir de documentação oficial e exemplos de código verificáveis.


## Executor isolado — primeira implementação

O PR agora inclui `tools/nexora-agent-executor.mjs`, testes de política e o contrato em [AGENT_SANDBOX.md](AGENT_SANDBOX.md). O executor exige uma imagem OCI com digest imutável, copia apenas arquivos rastreados do Git para um workspace temporário, desliga a rede, remove capacidades Linux, usa usuário não-root, aplica limites de recursos e verifica a allowlist após a execução. O resultado é um candidato empacotado, nunca um commit ou publicação automática.

**Limitação deliberada:** ainda não existe uma imagem OCI oficial do agente NEXORA nem um adaptador de inferência conectado. Portanto, esta entrega implementa o executor e seu contrato de segurança, não afirma que um agente autônomo já está operando. A execução real fica bloqueada até a imagem runner ser construída, revisada, publicada e fixada por digest. O Permission Manager continua sendo o autorizador de tarefas e operações.

## Fixação das GitHub Actions

As oito integrações usadas pelo workflow Android foram fixadas a commits completos, com comentários de versão para revisão:

| Integração | Commit fixado |
|---|---|
| checkout | `11bd71901bbe5b1630ceea73d27597364c9af683` |
| setup-node | `49933ea5288caeca8642d1e84afbd3f7d6820020` |
| setup-java | `dded0888837ed1f317902acf8a20df0ad188d165` |
| setup-android | `9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407` |
| setup-gradle | `af1da67850ed9a4cedd57bfd976089dd991e2582` |
| android-emulator-runner | `a421e43855164a8197daf9d8d40fe71c6996bb0d` |
| upload-artifact | `ea165f8d65b6e75b540449e92b4886f43607fa02` |
| download-artifact | `d3f86a106a0bac45b974a628896c90dbdf5c8093` |

O workflow agora usa permissões globais vazias; build recebe somente `contents: read`; apenas a etapa separada de publicação recebe `contents: write`. O checkout não persiste credenciais Git no workspace.

**Próxima camada recomendada:** gerar e manter `.github/workflows/actions.lock` com `gh actions-lock`. Esse lockfile é superior ao pin manual porque também registra dependências transitivas. Ele é gerado pela extensão oficial do GitHub CLI e não deve ser editado manualmente. O PR documenta o procedimento; ainda não declaro o lockfile gerado nem validado.
