# NEXORA Studio — protótipo de engenharia

## Objetivo

O NEXORA Studio é o ambiente interno para organizar, analisar, preparar, compilar, testar e entregar os próprios aplicativos da plataforma. Ele deve gerenciar projetos independentes, incluindo:

- **NEXORA:** Android nativo Kotlin + WebView, compilação por Gradle.
- **Ninja Shobu 3D:** jogo independente em Godot 4.5.1, exportação Android pelo motor Godot.

O Studio não deve confundir a interface de gerenciamento com o executor real. Uma ação só é considerada concluída quando o executor retorna evidência verificável e os testes correspondentes passam.

## Protótipo implementado nesta etapa

- Tela NEXORA Studio / Build Center no app Android.
- Seleção explícita do projeto (NEXORA ou Ninja Shobu Godot).
- Seleção do destino APK Android debug.
- Criação de um objeto JSON versionado `nexora.build-request.v1`.
- Compartilhamento explícito da solicitação pelo seletor nativo do Android.
- Auditoria da abertura do compartilhamento via PermissionManager.
- Validação Gradle para garantir que a tela e a função de solicitação estejam empacotadas.
- A solicitação contém repositório, ID e caminho do projeto, alvo, executor, modo e status `not_dispatched`.

### Limites atuais — não interpretar como funcionalidades prontas

Esta etapa **não** executa compilação local nem aciona GitHub Actions automaticamente. Também não lê o conteúdo dos projetos selecionados, não instala toolchains e não baixa APKs. A interface deixa esses limites visíveis para não simular sucesso.

## Arquitetura alvo

```text
NEXORA Studio (Android)
  ├── Project Registry
  ├── Code Intelligence / Analyzer
  ├── Build Request Manager
  ├── Permission Manager (obrigatório)
  ├── Operation Gateway (obrigatório)
  ├── Audit & Provenance
  └── Artifact Manager
          |
          v
  Build Orchestrator (serviço confiável)
      ├── Android Gradle Worker
      ├── Godot Android Worker
      └── Test / Signing / Verification Workers
          |
          v
  Artifact Store
      ├── APK + SHA-256 + build manifest
      ├── assinatura/certificado público
      ├── logs e relatórios de teste
      └── origem commit/tag + versões de toolchain
```

## Integração de execução — próximo marco

1. Criar um Build Orchestrator fora do processo Android.
2. Autenticar o app sem colocar token pessoal do GitHub ou chave privada dentro do APK.
3. Preferir GitHub App / backend com credenciais de curta duração e permissões mínimas.
4. Aceitar apenas projetos, branches, workflows e alvos permitidos por política.
5. Validar a solicitação e passar pelo Permission Manager e Operation Gateway.
6. Criar uma execução GitHub Actions com workflow allowlisted.
7. Acompanhar estados reais: queued, running, failed, succeeded.
8. Obter artefatos por API autenticada, verificar SHA-256 e assinatura e apresentar proveniência.
9. Instalar apenas após confirmação do usuário; nunca substituir app instalado automaticamente.

## Compilação local e remota

### Fase inicial: compilação remota

É a opção recomendada para Godot e para os primeiros APKs Android. O celular controla o fluxo e recebe o resultado; o executor isolado fornece SDKs, NDK, JDK, Gradle e templates. Isso reduz consumo de armazenamento, memória e CPU no aparelho e permite builds reproduzíveis.

### Fase posterior: compilação no aparelho

Investigar um runtime de build local para projetos Android simples, com toolchains sob demanda, limites de espaço/memória, processos isolados e cancelamento. Não presumir que todos os projetos Gradle ou Godot possam compilar no Moto G04s. Medir tempo, memória, temperatura, armazenamento e confiabilidade antes de habilitar.

## Analyzer / ferramenta de análise

O analisador deve ser um módulo independente com entradas e resultados estruturados:

- Inventário de arquivos e módulos.
- Detecção de linguagens, motores, versões e dependências.
- Validação de manifests, Gradle, presets Godot e configurações.
- Execução de testes estáticos e comandos permitidos em worker isolado.
- Classificação de erros com evidência, arquivo, linha, log e hipótese.
- Sugestões de correção em diff revisável; nunca alterar arquivos sem autorização.
- Repetição de testes após correções e comparação antes/depois.
- Relatório de qualidade, riscos, compatibilidade e artefatos.

A análise por IA deve distinguir fato observado, hipótese e recomendação. Não pode declarar build aprovado sem log de sucesso e verificação do APK.

## Segurança obrigatória

- Todas as ações privilegiadas passam pelo Permission Manager e Operation Gateway.
- Negar por padrão; escopo mínimo; consentimento explícito para operações relevantes.
- Workers efêmeros, sem acesso aos dados privados do telefone.
- Não armazenar PAT, token de longa duração ou keystore de produção no APK, repositório ou logs.
- Separar código-fonte, dados, artefatos e credenciais.
- Não carregar DEX/JAR/SO ou scripts arbitrários baixados dentro do processo privilegiado da NEXORA.
- Assinatura de release protegida em serviço/ambiente seguro; debug signing separado.
- Manifesto de build, hashes, origem do código, versões do SDK e logs de auditoria.
- Aprovação humana antes de instalar, publicar, substituir, apagar ou alterar aplicações.

## Critérios de aceite do próximo marco

- Solicitação criada no app e validada no serviço.
- Workflow real disparado sem token pessoal embutido no APK.
- Estados e falhas apresentados no Studio.
- APK recebido, tamanho > 0, integridade ZIP, package ID, ABI, assinatura e SHA-256 verificados.
- Smoke test no emulador.
- Artefato acompanhado de commit, versão do motor/SDK e logs.
- Instalação física no Moto G04s feita pelo usuário, com feedback registrado.

## Referências

- Android build CLI: https://developer.android.com/build/building-cmdline
- Android build overview: https://developer.android.com/build
- Android app-specific storage: https://developer.android.com/training/data-storage/app-specific
- Android security tips: https://developer.android.com/privacy-and-security/security-tips
- Godot 4.5 Android export: https://docs.godotengine.org/pt-br/4.5/tutorials/export/exporting_for_android.html
- Godot 4.5 command line: https://docs.godotengine.org/pt-br/4.5/tutorials/editor/command_line_tutorial.html
- GitHub Actions: https://docs.github.com/pt/actions
- Code on the Go: https://appdevforall.org/code-on-the-go/
- Derle: https://derle.app/build-an-android-app-on-your-phone

## Etapa 1 — contrato inicial do executor

O workflow `.github/workflows/android-apk.yml` agora aceita disparo manual estruturado com:

- `project`: `nexora`, `ninja-shobu-godot` ou `all`.
- `request_id`: identificador correlacionável da solicitação (até 80 caracteres alfanuméricos, ponto, hífen ou sublinhado).
- `source_sha`: SHA esperado opcional, rejeitado se não corresponder ao commit do ref selecionado.

O disparo manual é limitado às branches explicitamente permitidas no workflow. Cada job é selecionado pelo projeto solicitado. Builds publicam um `build-manifest.json` junto ao APK e SHA-256, com ID da solicitação, projeto, alvo, commit, ref e execução do GitHub Actions. As permissões do workflow foram reduzidas para leitura de conteúdo.

### Estado real da integração

- [x] Workflow preparado para receber solicitações identificadas e selecionar o projeto.
- [x] Manifesto de proveniência gerado junto aos artefatos.
- [x] Permissão de escrita desnecessária removida do token padrão do workflow.
- [ ] Serviço Build Orchestrator autenticado e implantado.
- [ ] Autenticação do aplicativo ao serviço, sem segredo compartilhado embutido no APK.
- [ ] Disparo do workflow pelo serviço e consulta de estados reais.
- [ ] Download autenticado e verificação do artefato no aplicativo.

A interface Android ainda não deve apresentar o executor como conectado. A ligação ponta a ponta depende de um serviço confiável implantado e de uma identidade GitHub App configurada com acesso mínimo ao repositório. Não usar token pessoal de longa duração no aplicativo.


## Build Orchestrator — primeira fatia de código

Foi criado o módulo isolado `services/build-orchestrator/` em Node.js 20+, sem dependências externas nesta primeira fatia.

- Núcleo de coordenação com identidade injetável, autorização obrigatória do Permission Manager e execução obrigatória pelo Operation Gateway.
- Allowlist fixa para repositório, workflow, projetos, alvo e branches.
- UUID gerado no servidor e idempotência por identidade autenticada.
- Interfaces injetáveis para GitHub dispatch/status, auditoria e verificação de artefatos.
- Validação HMAC-SHA256 do corpo bruto de webhooks e deduplicação por delivery ID.
- Verificação cruzada do manifesto e SHA-256 antes de chamar o verificador de ZIP, package ID e assinatura.
- API HTTP mínima para solicitar build, consultar status e receber webhooks.

### Limites e validação

Este é um primeiro núcleo testável, **não uma integração de produção**. Persistência, identidade real, política/consentimento duráveis, GitHub App, download seguro do ZIP, verificação real da assinatura Android, armazenamento privado e entrega autenticada ainda dependem de adaptadores e testes de integração. O estado em memória não sobrevive a reinicializações e não pode ser usado em produção.

A suíte inclui testes automatizados de autenticação, negação de autorização, allowlist, idempotência, HMAC, deduplicação, recuperação de status e validação de manifesto/hash. O CI do repositório precisa executar esses testes antes de qualquer ligação ao Studio.


## Build Orchestrator — persistent service implementation

The isolated module now includes a PostgreSQL migration and durable request, idempotency, approval, audit, webhook-delivery and artifact metadata tables. The production composition uses OIDC JWT verification against a configured JWKS and subject allowlist, a separate approver role, a GitHub App installation token scoped to the Nextory repository with Actions permission, and a private S3-compatible artifact store.

The API now includes request creation, human approval, owner-only history/status, signed webhook handling and owner-authenticated artifact download. Artifact processing checks the exact workflow run's artifact, validates ZIP paths and expansion limits, compares manifest/run/ref/commit/checksum, verifies the APK package ID with Android SDK tools, verifies its signature with `apksigner`, and stores the APK privately before issuing a short-lived download URL.

### Operational gates still open

- No identity provider, GitHub App, webhook secret, database instance, object-storage bucket, IAM role, TLS endpoint or hosting environment has been configured.
- A deployment must use a secret manager for the GitHub App private key and webhook secret, and workload identity/role-based credentials for the private object store. No long-lived GitHub token belongs in the APK.
- The storage bucket must have Block Public Access enabled and a lifecycle policy matching the artifact retention setting.
- The host must provide PostgreSQL, Node.js 20+, Android Build Tools 35.0.0 (`aapt` and `apksigner`) and HTTPS termination.
- The package lockfile, full database-backed CI run, artifact ZIP/signature integration tests and end-to-end test against a dedicated GitHub App installation remain release gates.
- The Android Studio UI remains disconnected until all of those gates pass.
