# Inventário técnico real — NEXORA e projetos relacionados

**Data da leitura:** 10/12/2026  
**Repositório examinado:** `josetdossantos/Nextory`  
**Escopo:** leitura de branches, árvores Git, manifests, workflows, módulos e testes.  
**Limite desta revisão:** inspeção estática do conteúdo remoto; não equivale a executar builds/testes localmente nem a validar APK em aparelho físico.

## 1. Visão geral das branches

| Branch | Papel observado | Conteúdo confirmado |
|---|---|---|
| `main` | Linha principal | Referência de comparação; não usada como fonte automática de todos os módulos |
| `feat/nexora-ninja-product-rebuild` | Laboratório/documentação da nova fase | NEXORA Android, core JS, Build Orchestrator inicial, Ninja Shobu Godot e docs de integração |
| `feat/nexora-build-center-agent-manager` | Evolução do centro de build | Native Execution, worker Docker, Agent Manager, aprovação, testes e migrações adicionais |
| `feat/nexora-identity-manager` | Identidade | `IdentityManager` e testes |
| `feat/nexora-identity-manager-clean` | Variante limpa de identidade | Deve ser comparada antes de escolher uma implementação |
| `feat/nexora-permission-manager-owasp-hardening` | Segurança/autorização | Revogação, consentimento vinculado à operação/payload, gateway e testes |
| `feat/nexora-infrastructure-foundation` | Infraestrutura NEXORA | Android shell, core JS, docs de arquitetura/segurança |
| `feat/nexora-os-buildroot-prototype` | Pesquisa NEXORA OS | Workflow Buildroot e arquitetura de protótipo |
| `feat/nexora-study-academy` | Academia | Assets web e documentação da Academia |
| `feature/nexora-earth-space-humanity-global-0.2.0` | Pesquisa/conhecimento/space | Dossiês, knowledge index, missões, sandbox de agentes e testes |
| `feature/nexora-world-knowledge-dossier-0.1.0` | Dossiê de conhecimento | Conteúdo de pesquisa e módulos web |
| `feature/nexus-ia-foundation-0.1.0` | Aplicativo Nexus IA | Projeto Android separado com namespace `com.nexus.ia` |
| `feat/nexus-shobu-foundation` | Plataforma Nexus Shobu | Templates Godot 2D/3D e schema de pacotes de conteúdo |
| `feat/ninja-shobu-0.2-world-combat-story` | Jogo Ninja Shobu | Projeto Godot 4, cena 3D, personagem procedural, equipamentos, configurações e testes |
| `feat/ninja-shobu-godot4-foundation` | Fundação anterior do jogo | Deve ser comparada com 0.2 antes de reaproveitar |
| `game/ninja-shobu-full-prototype` | Protótipo anterior/alternativo | Assets Android e testes de recursos; não presumir equivalência com Godot 3D atual |

Também existem branches de pesquisa Android 0.7.0, App/Game Lab 0.6.0, DRM, Link Manager e Web Studio. São incrementos ou módulos da plataforma, não produtos automaticamente independentes.

## 2. Stack e versões verificadas

### Android / Kotlin
- Android Gradle Plugin: **8.7.3**.
- Kotlin Android plugin: **2.0.21**.
- Compile SDK: **35**.
- Target SDK: **35**.
- Min SDK: **26**.
- Java source/target e Kotlin JVM target: **17**.
- Gradle properties: AndroidX habilitado; execução paralela habilitada.
- Nexus IA usa o mesmo AGP/Kotlin/SDK/JVM, mas é projeto Android separado, namespace `com.nexus.ia`, versão declarada `0.1.0`.
- O inventário de árvores não identificou `gradle/wrapper/gradle-wrapper.properties` na branch de laboratório examinada. Confirmar wrapper e distribuição antes de considerar o build reproduzível.

### Node.js / NPM
- Core declara Node **>=20**.
- Build Orchestrator declara Node **>=20.10**.
- Build Orchestrator: ESM, testes com `node --test --test-concurrency=1`.
- Dependências diretas observadas:
  - `@aws-sdk/client-s3` **3.1186.0**
  - `@aws-sdk/s3-request-presigner` **3.1186.0**
  - `@octokit/auth-app` **8.3.1**
  - `@octokit/rest` **22.0.1**
  - `jose` **6.3.1**
  - `pg` **8.23.1**
  - `yauzl` **3.4.0**
- Não foi identificado `package-lock.json` nas árvores examinadas; fixar árvore transitiva e gerar lockfile é requisito antes de implantação reproduzível.

### Godot / Ninja Shobu / Nexus Shobu
- Projeto Ninja Shobu declara Godot **4.5** no `project.godot`; documentação e workflow apontam Godot **4.5.1 Standard**.
- Renderizador **Compatibility / GL Compatibility**, incluindo configuração mobile.
- Nexus Shobu fornece starters Godot 4 2D e 3D com GL Compatibility.
- Não foi encontrada declaração de versão mínima/pin do Godot nos templates Nexus; padronizar versão e templates de exportação antes de integrar.
- A configuração automática de gráficos do Ninja Shobu usa heurística de CPU/plataforma/resolução de tela; a própria documentação reconhece que não mede RAM/GPU diretamente.

### CI / automação
- CI Node usa Node 20 e PostgreSQL 16 para testes de integração.
- Android workflow configura JDK 17 e Android SDK; deve-se conferir versões exatas de Build Tools, SDK platform, NDK e Godot export templates em cada workflow completo.
- Workflow Godot configura 4.5.1.
- Workflow Buildroot existe em branch própria; não é parte do build Android normal.

## 3. Mapa de módulos, interfaces e dependências

| Módulo | Interface/entrada observada | Dependências | Estado |
|---|---|---|---|
| Android shell NEXORA | Activity Kotlin + WebView e bridge JavaScript | Android SDK 35, Kotlin, Java 17 | Código existente; bridge e permissões precisam de revisão de segurança ponta a ponta |
| AppModule | consulta apps launcher | Android PackageManager + PermissionManager Kotlin | Implementação inicial |
| DeviceModule | snapshot básico de bateria/modelo/armazenamento do app | Android BatteryManager, Build, StatFs | Implementação inicial; não é diagnóstico completo do aparelho |
| Permission Manager JS | grants por ator/capacidade/recurso/nível de acesso; approvals | Node runtime; memória local | Executável e testado; estado em memória, não serviço persistente |
| Operation Gateway | `execute(request,payload)` encaminha para adapter | Permission Manager + Audit Log + adapters | Executável e testado; contrato ainda precisa de identidade autenticada |
| Audit Log | `record/list` | memória local | Executável; não é trilha durável multi-processo |
| Identity Manager | `authenticate(proof)` via verifier confiável | adaptador de verificação, issuer confiável | Branch própria; domínio em processo, não autenticação de sistema operacional |
| Build Orchestrator | HTTP API de solicitações, aprovação, histórico, status, webhook e artefatos | Node, PostgreSQL, OIDC/JWKS, GitHub App, S3 compatível, ZIP/APK verifier | Código e testes; Studio não conectado, sem implantação/credenciais/recursos cloud |
| Native Execution | job tipado, SHA imutável, templates allowlist, limites e idempotência | scheduler, OIDC, Docker worker, GitHub source provider | Código em branch de evolução; exige sandbox e infraestrutura real validada |
| Agent Manager | worker registration, heartbeat, claim, lease, retry, idempotency | Node; armazenamento em memória no protótipo | Testado localmente; não executa código e não é daemon/runner instalado |
| Agent Sandbox | task JSON, allowlist de caminhos, imagem OCI por digest | Docker, imagem runner revisada, limites de recursos | Código/testes em branch global; execução depende de imagem real e integração com Permission Manager |
| Nexus Shobu templates | projetos Godot 2D/3D e schema JSON de content pack | Godot 4; validador de schema/assinatura ainda a consolidar | Fundação documental/templates; não é fábrica de jogos operacional |
| Ninja Shobu | cena Godot, scripts de personagem/equipamento/configuração | Godot 4.5.1, export templates Android | Protótipo; humanoide ainda procedural/provisório |
| Nexus IA | app Android separado | AGP 8.7.3, Kotlin 2.0.21, SDK 35, Java 17, JUnit 4.13.2 | Fundação Android com testes unitários; serviços/modelos e integração ainda precisam ser auditados |
| NEXORA OS | workflow e documentação Buildroot | Buildroot, toolchain, Linux, QEMU (versões exatas a conferir) | Pesquisa/protótipo; não é sistema móvel pronto |
| Academia / Knowledge / Space | páginas web e módulos de conteúdo | assets WebView; contratos de dados a confirmar | módulos de conteúdo/pesquisa, não serviços de produção |

## 4. Testes encontrados

### Core NEXORA
- `test/permission-manager.test.js`
- `test/operation-gateway.test.js`
- `test/approval-center.test.js` e `test/governance-policy.test.js` em branch Build Center.
- `test/identity-manager.test.js` em branch Identity.

Coberturas documentadas incluem negação por padrão, escopo, expiração, aprovação, replay, bloqueio de adapter e redação de segredos. Ainda é necessário validar concorrência, persistência e identidade real.

### Build Orchestrator / workers
- testes de core, persistência, PostgreSQL, HTTP/PostgreSQL, identidade, ZIP/APK, native execution, worker, scheduler e E2E.
- Agent Manager: `services/nexora-agent-manager/test/agent-manager.test.js`.
- Agent Sandbox: `test/agent-sandbox.test.js`, com digest imutável, allowlist e flags Docker restritivas.

A presença dos testes no Git não prova que passaram no último commit. Precisamos consultar execução e logs do Actions por SHA.

### Ninja Shobu
- `ninja-shobu-godot/tests/test_game_settings.gd`
- `ninja-shobu-godot/tests/test_equipment_manager.gd`
- smoke test headless do projeto Godot no workflow.
- Testes de configurações verificam persistência e aplicação em cena; teste de equipamentos verifica slots/attachments.
- Ainda faltam testes completos de combate, IA inimiga, campanha, salvamento, progressão e validação física no Moto G04s.

### Nexus Shobu / Nexus IA
- Nexus Shobu: CI de fundação e schema; ainda não há suíte de jogo funcional nos templates.
- Nexus IA: `AlgorithmWorkbenchTest.kt` e `PermissionManagerTest.kt`.

## 5. Funcionalidades incompletas ou bloqueios identificados

1. **NEXORA Studio:** interface ainda prepara solicitação; não está ligada ao executor de build.
2. **Produção do Build Orchestrator:** faltam OIDC real, GitHub App provisionado, PostgreSQL provisionado, storage privado, secrets manager, deploy HTTPS, lockfile e E2E contra instalação real.
3. **Permission Manager:** protótipo em memória não deve ser usado como fronteira de segurança multiusuário/multiprocesso.
4. **Agent Manager:** estado em memória; workers são registros lógicos, não runners em execução.
5. **Native Execution:** código de worker/sandbox exige validação de imagem OCI, isolamento, políticas, persistência e teste de falhas antes de aceitar tarefas reais.
6. **Ninja Shobu:** personagem final original rigged/animado ainda não existe; campanha, chefes, conteúdo e progressão permanecem incompletos.
7. **Nexus Shobu:** templates e schema existem; gerador, biblioteca de assets, pipeline de arte, validação completa e build factory ainda não estão completos.
8. **NEXORA OS:** trilha Buildroot/QEMU é distinta do Android; não substituir Android nem alegar compatibilidade com Moto G04s sem bootloader/kernel/device tree e validação específica.
9. **Super APP 2.0/3.0:** nenhuma branch com esse nome foi encontrada na listagem atual. Não classificar como código inexistente em definitivo; falta localizar eventual outro repositório/branch.
10. **NEXORA Spatial:** nenhum módulo específico de avatar/AR/espacial foi identificado nesta árvore. Tratar como requisito/linha futura até localizar implementação.

## 6. Candidatos para integração isolada (não executada)

| Ordem | Contrato a testar | Razão | Gate de segurança |
|---|---|---|---|
| 1 | Identity Manager → Permission Manager → Operation Gateway | Estabelece identidade confiável antes de autorizar adapters | identidade autenticada, escopo, expiração, revogação, replay e auditoria |
| 2 | Permission Manager/Gateway → Build Orchestrator | Faz o pedido de build passar pelo controle único | aprovação humana, idempotência, SHA imutável, tenant/projeto e deny-by-default |
| 3 | Build Orchestrator → Agent Manager/Native Execution | Coordena tarefas e workers sem misturar responsabilidades | worker isolado, limites, leases, cancelamento, logs e persistência |
| 4 | Nexus Shobu templates → pipeline de validação Godot | Testa templates reutilizáveis sem modificar Ninja Shobu | cópia descartável, versão Godot pinada, conteúdo declarativo |
| 5 | Pipeline Nexus Shobu → Ninja Shobu (somente leitura) | Verifica se o jogo pode servir de projeto de referência | nunca sobrescrever projeto original; PR separado e testes de regressão |

## 7. Regras para a próxima fase

- Nenhum merge da PR #23 nesta etapa.
- Nenhuma substituição de branch, APK, package ID, save ou identidade de produto.
- Prototipar contratos em sandbox com cópias descartáveis e commits próprios.
- Não habilitar acesso de rede, credenciais ou execução arbitrária para agentes.
- Registrar evidência por SHA: testes executados, logs, artefatos e limites.
- Separar teste CI, teste emulador e teste físico no Moto G04s.
- Não declarar produto operacional a partir de telas, schemas ou testes isolados.

## 8. Referências de código examinadas

- `feat/nexora-ninja-product-rebuild`: Android shell, core JS, Build Orchestrator inicial, Ninja Shobu Godot e workflows.
- `feat/nexora-build-center-agent-manager`: Native Execution, workers, Agent Manager e testes.
- `feat/nexora-identity-manager`: Identity Manager.
- `feat/nexora-permission-manager-owasp-hardening`: endurecimento de autorização.
- `feat/nexus-shobu-foundation`: templates e schema de conteúdo.
- `feat/ninja-shobu-0.2-world-combat-story`: jogo Godot e testes.
- `feature/nexus-ia-foundation-0.1.0`: aplicativo Nexus IA.
- `feature/nexora-earth-space-humanity-global-0.2.0`: conhecimento, missões e sandbox.
- `feat/nexora-os-buildroot-prototype`: arquitetura e workflow NEXORA OS.
