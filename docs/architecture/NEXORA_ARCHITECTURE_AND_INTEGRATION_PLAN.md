# NEXORA — Arquitetura e Plano Oficial de Integração

- **Status:** proposta arquitetural oficial de referência; sujeita a revisão e evolução. Não significa que todos os componentes estejam implementados.
- **Versão:** 1.0
- **Data da pesquisa:** 10 de dezembro de 2026
- **Escopo:** plataforma NEXORA, seus serviços de desenvolvimento/execução e o módulo NEXORA AI Tutor 3D.
- **Branch de documentação:** `feat/nexora-build-center-agent-manager`
- **Princípio:** reutilizar padrões e componentes comprovados, preservar substituibilidade e não incorporar dependências sem necessidade demonstrada.

## 1. Resumo executivo

A NEXORA será uma plataforma aberta de criação, compilação, teste, distribuição e aprendizagem de software. Deve atender iniciantes e profissionais, permitir equipes de agentes especializados e trabalhadores de execução, e manter governança institucional, isolamento entre tenants e trilha de auditoria.

A plataforma não deve depender exclusivamente do GitHub nem de um fornecedor de CI, nuvem, IA ou avatar. O GitHub é o primeiro adaptador de código e CI, não o núcleo proprietário da NEXORA.

A arquitetura separa:

1. **Control Plane:** identidade, permissões, políticas, aprovação, fila, scheduler, persistência e auditoria.
2. **Execution Plane:** trabalhadores especializados e ambientes isolados que recebem contratos tipados e executam tarefas.
3. **Integration Plane:** adaptadores substituíveis para GitHub/GitLab/Bitbucket, armazenamento, observabilidade e provedores de IA.
4. **Experience Plane:** NEXORA Studio Android/Web, painel de projetos, acessibilidade e tutoria 3D.

A gratuidade refere-se ao acesso e ao software da plataforma. Ela não elimina custos físicos de computação, armazenamento, transferência de dados, energia, domínios, modelos de IA ou suporte. A política deve impedir custos ocultos e nunca prometer capacidade computacional ilimitada sem financiamento sustentável.

## 2. Objetivos e não objetivos

### Objetivos

- Criar e manter projetos Android, jogos Godot, aplicações web e serviços.
- Traduzir pedidos em linguagem natural em planos, tarefas e contratos executáveis.
- Executar testes e builds em workers isolados, com logs, artefatos e evidências.
- Permitir diferentes provedores e workers sem acoplar o produto a um único fornecedor.
- Fornecer tutoria contextual, acessível e progressiva, incluindo avatar 3D opcional.
- Manter software livre/open-source sempre que tecnicamente e juridicamente possível.
- Oferecer cotas transparentes, limites contra abuso e caminhos para execução local ou workers comunitários.

### Não objetivos desta versão

- Substituir imediatamente GitHub, GitLab, Gradle, Godot ou todos os serviços de CI.
- Adotar Kubernetes, Temporal, Dagger Cloud, OPA, SPIRE ou uma plataforma externa antes de demonstrar necessidade.
- Executar código arbitrário de terceiros no processo principal do Android ou no servidor de controle.
- Prometer compilação gratuita e ilimitada hospedada pela NEXORA.
- Tornar o avatar 3D obrigatório para usar a plataforma.
- Publicar apps, assinar releases ou executar operações privilegiadas sem autorização específica e trilha de auditoria.

## 3. Princípios arquiteturais obrigatórios

1. **Security by design:** negar por padrão; menor privilégio; identidade verificada no servidor.
2. **Permission Manager + Operation Gateway:** toda operação privilegiada passa por autorização, política e gateway.
3. **Isolamento multi-tenant:** nenhum projeto pode ler ou modificar dados de outro tenant.
4. **Separação controle/execução:** o control plane agenda; workers isolados executam.
5. **Contratos tipados e versionados:** cada job declara template, versão, entradas, limites, identidade, origem imutável e resultado.
6. **Fonte imutável:** builds vinculados a commit SHA completo e verificação de ancestralidade/ref autorizada.
7. **Reprodutibilidade:** versões de toolchain, imagens, dependências e workflows fixadas por versão/digest.
8. **Observabilidade e evidências:** logs limitados e redigidos, métricas, traces, artefatos, checksums e histórico.
9. **Resiliência:** idempotência, leases, heartbeat, retry limitado, timeout, cancelamento e reconciliação.
10. **Substituibilidade:** interfaces internas estáveis; adaptadores específicos por fornecedor.
11. **Acessibilidade por padrão:** interface utilizável sem voz, câmera, animações ou avatar.
12. **Custo sustentável:** cotas, quotas, cache, retenção, rate limits e estimativa antes de tarefas caras.

## 4. Arquitetura de referência

```text
NEXORA Studio (Android / Web)
  |-- AI Tutor (texto, voz, avatar 3D opcional)
  |-- Project Workspace / Build Center
  v
Experience API / BFF
  v
AI Project Manager + Agent Coordinator
  |-- planner / code assistant / reviewer / test analyst / tutor
  v
Control Plane
  |-- Identity Provider
  |-- Permission Manager
  |-- Policy Engine
  |-- Approval Center
  |-- Operation Gateway
  |-- Task Queue + Scheduler
  |-- PostgreSQL (state, metadata, audit)
  |-- Artifact metadata + event outbox
  v
Worker Gateway (mTLS/OIDC, scoped capabilities)
  |-- Node.js worker
  |-- Android/Gradle worker
  |-- Godot worker
  |-- future workers (web, Python, native, etc.)
  v
Disposable execution sandbox
  |-- immutable source snapshot
  |-- pinned toolchain/image
  |-- CPU/RAM/PID/disk/time/network quotas
  |-- logs, test results, SBOM/provenance, artifacts
  v
Artifact storage (private, encrypted, expiring URLs)

Integration adapters:
  GitHub | GitLab | Bitbucket | object storage | observability | AI providers
```

### Fluxo de execução

1. Usuário ou agente autenticado cria uma solicitação.
2. API resolve a identidade confiável; não confia em `actorId`, role ou tenant enviados pelo cliente.
3. Policy Engine verifica tenant, projeto, capacidade, origem, ref, template, limites e risco.
4. Job é persistido com chave de idempotência e contrato versionado.
5. Scheduler seleciona worker autorizado e compatível.
6. Worker autentica sua identidade, obtém lease e heartbeat.
7. Source Provider materializa o commit imutável.
8. Sandbox executa somente o template permitido e dentro dos limites.
9. Worker envia estado, logs redigidos, resultados e artefatos.
10. Control Plane valida resultado, registra evidências e notifica Studio/agentes.
11. Correções são propostas como novas alterações; operações de escrita/publicação passam por aprovação específica.

## 5. Stack recomendada e decisões

Classificação:
- **Adotar agora:** componente necessário e compatível com a implementação existente.
- **Manter como adaptador:** integração inicial, substituível.
- **Avaliar por benchmark:** não adicionar ainda.
- **Não adotar nesta fase:** custo/complexidade sem benefício comprovado.

| Camada | Escolha inicial | Alternativas | Decisão |
|---|---|---|---|
| Linguagem do control plane | Node.js (ESM) | Go, Java/Kotlin | Adotar agora; já usado no Build Orchestrator. |
| Persistência transacional | PostgreSQL | SQLite para desenvolvimento local | Adotar agora no servidor; SQLite não substitui isolamento/concorrência de produção. |
| Identidade de usuários | OIDC + JWKS | SAML via IdP, passkeys | Adotar OIDC; subject allowlist atual é provisória. |
| Identidade worker | OIDC workload identity | SPIFFE/SPIRE | OIDC primeiro; avaliar SPIFFE/SPIRE quando houver múltiplos hosts/ambientes. |
| Código e CI | GitHub App adapter | GitLab App/OAuth, Bitbucket | Manter adaptador GitHub inicial; não acoplar o domínio ao GitHub. |
| Fila/scheduler | Scheduler próprio + PostgreSQL + leases | Temporal, RabbitMQ, NATS | Manter solução atual até métricas justificarem substituição. |
| Worker Node | Processo separado + contrato versionado | Jenkins/Buildkite agents | Adotar o worker próprio; estudar modelos de agentes externos. |
| Sandbox inicial | Docker Engine em host dedicado, imagem por digest | rootless, gVisor, Kata, microVM | Apenas para validação controlada; não abrir execução pública arbitrária. |
| Build engine | scripts/Gradle/Godot em templates | BuildKit, Dagger | Avaliar Dagger/BuildKit em benchmark; não adicionar como camada obrigatória ainda. |
| Android | Gradle Wrapper + Android SDK/Build Tools | Bitrise/Codemagic como serviço externo | Adotar Gradle Wrapper; builds devem ser reproduzíveis e verificáveis. |
| Jogos | Godot headless/export templates | Unity/Unreal quando necessário | Adotar Godot para o escopo atual de jogos. |
| Artefatos | S3-compatible privado + URLs curtas | MinIO/self-hosted, outro object store | Interface de storage substituível; controlar egress e retenção. |
| Telemetria | logs estruturados + métricas básicas | OpenTelemetry Collector, Prometheus, Grafana, Jaeger | Instrumentar padrões OTel; implantar stack completa somente quando necessária. |
| Policy engine | Policy Engine NEXORA com interfaces e testes | OPA/Rego | Manter política própria inicial; avaliar OPA quando regras se tornarem complexas e compartilhadas. |
| Portal | NEXORA Studio próprio | Backstage | Não adotar Backstage agora; usar como referência de catálogo e templates. |
| Avatar 3D | Three.js + VRM opcional no WebView | Godot, Babylon.js, MetaHuman | Protótipo leve Three.js/VRM; testar desempenho no Moto G04s de referência e outros aparelhos. |
| Voz/IA | interfaces de provider e fallback texto | serviços cloud e modelos locais | Não fixar fornecedor; custos de inferência devem ser mensurados e transparentes. |

### Estado de implementação conhecido no repositório

O Build Orchestrator já contém serviço Node.js separado, PostgreSQL, OIDC/JWKS, GitHub App adapter, workflow dispatch/status, validação de webhooks, verificação de artefatos APK, armazenamento S3-compatible e scheduler/worker nativo em desenvolvimento. O README do serviço declara que o Studio ainda não está conectado e que credenciais/infraestrutura de produção não foram provisionadas.

A execução nativa deve permanecer desativada por padrão até os testes e a aceitação operacional. A integração E2E com issuer local/fake source adapter não comprova uma instalação real de GitHub App ou OIDC de produção.

## 6. Licenças e política de dependências

As licenças abaixo são referências do projeto upstream consultadas na data indicada. A licença da versão efetivamente incorporada e de suas dependências transitivas deve ser verificada no momento da adoção. Não é parecer jurídico.

| Tecnologia | Licença upstream consultada | Implicação e observação |
|---|---|---|
| Node.js | MIT para o projeto, com avisos/licenças de componentes incluídos | Preservar notices e auditar dependências distribuídas. |
| PostgreSQL | PostgreSQL License | Permissiva; preservar avisos. |
| Godot Engine | MIT | Preservar copyright/licença; assets e plugins têm licenças próprias. |
| Gradle Build Tool | Apache-2.0 | Separar licença do software da licença da documentação e serviços comerciais. |
| Jenkins | MIT | Plugins devem ser avaliados individualmente. |
| Dagger Engine | Apache-2.0 | Engine open-source; Dagger Cloud é serviço pago. |
| Temporal Server | MIT | Self-hosting não elimina custos operacionais; cloud é produto separado. |
| Open Policy Agent | Apache-2.0 | Preservar licença e avisos. |
| SPIRE | Apache-2.0 | Avaliar dependências e configuração operacional. |
| gVisor | Apache-2.0 | Verificar suporte do host/kernel e compatibilidade. |
| Kata Containers | Apache-2.0 | Exige suporte de virtualização e configuração do host. |
| OpenTelemetry Collector | Apache-2.0 | Componentes/exporters adicionais podem ter licenças próprias. |
| Prometheus | Apache-2.0 | Operação e retenção geram custos de infraestrutura. |
| Backstage | Apache-2.0 | Plugins e módulos da comunidade devem ser auditados separadamente. |
| Three.js | MIT | Modelos 3D, animações, fontes e texturas não herdam automaticamente MIT. |
| VRM | Especificação/formato com metadados de licença por avatar | Verificar direitos de uso, redistribuição, modificação e atuação de cada modelo. |
| Docker Engine/Moby | Componentes open-source, incluindo Apache-2.0 em Moby | Distinguir Docker Engine de Docker Desktop. Docker Desktop tem termos comerciais próprios. |

### Regras de conformidade

- Manter inventário de dependências diretas e transitivas (SBOM).
- Guardar nome, versão exata, URL upstream, licença SPDX, checksum e justificativa de uso.
- Preservar `LICENSE`, `NOTICE`, copyright e atribuições exigidas.
- Bloquear dependências sem licença identificável até revisão.
- Avaliar separadamente licenças de plugins, modelos 3D, vozes, fontes, datasets e conteúdo de treinamento.
- Não confundir software open-source com hospedagem, suporte, API ou inferência gratuita.
- Revisar licenças e vulnerabilidades em cada atualização relevante.

Fontes primárias:
- Godot: https://godotengine.org/license/
- PostgreSQL: https://www.postgresql.org/about/licence/
- Gradle: https://docs.gradle.org/current/userguide/licenses.html
- Jenkins: https://github.com/jenkinsci/jenkins/blob/master/LICENSE.txt
- Dagger: https://github.com/dagger/dagger
- Temporal: https://github.com/temporalio/temporal/blob/main/LICENSE
- OPA: https://github.com/open-policy-agent/opa/blob/main/LICENSE
- SPIRE: https://github.com/spiffe/spire/blob/main/LICENSE
- gVisor: https://github.com/google/gvisor/blob/master/LICENSE
- Kata: https://github.com/kata-containers/kata-containers/blob/main/LICENSE
- OpenTelemetry: https://github.com/open-telemetry/opentelemetry-collector/blob/main/LICENSE
- Prometheus: https://github.com/prometheus/prometheus/blob/main/LICENSE
- Backstage: https://github.com/backstage/backstage/blob/master/LICENSE
- Three.js: https://threejs.org/license/
- VRM avatar license metadata: https://vrm.dev/en/vrm/meta/license/
- Docker Desktop terms: https://docs.docker.com/subscription-billing/desktop-license/

## 7. Custos operacionais e sustentabilidade

### Custos que não podem ser tratados como zero

1. CPU/RAM/GPU e horas de worker.
2. Armazenamento de código, caches, logs, banco e artefatos.
3. Transferência de dados e egress.
4. Domínio, DNS, TLS, monitoramento e backups.
5. Segurança, resposta a incidentes e manutenção.
6. Tokens e inferência de modelos de IA, voz e geração.
7. Distribuição de aplicativos e serviços de terceiros, quando houver cobrança.
8. Trabalho humano de moderação, suporte e revisão.

### Referências de preço consultadas (USD; podem mudar)

| Serviço | Informação publicada consultada | Como usar na decisão |
|---|---|---|
| GitHub Actions | Runner padrão em repositórios públicos e self-hosted runners podem ser gratuitos; repositórios privados têm cotas e cobrança conforme plano/uso. | Não usar GitHub-hosted runners como garantia de capacidade gratuita universal. |
| GitHub Actions Linux x64 2-core | Tabela consultada indicava US$ 0,006/min para uso faturável. | Usar apenas como referência de cálculo, confirmar plano e cota antes de provisionar. |
| Buildkite | Plano Free com limites; Hosted Linux Agents anunciados a US$ 0,004 por vCPU-min, além de condições do plano. | Não contratar como núcleo da plataforma; comparar com workers próprios. |
| Dagger Engine | Engine open-source pode rodar localmente/no servidor próprio sem custo de licença. | Custo passa a ser hardware e operação. |
| Dagger Cloud | Preços publicados por uso e planos; página consultada indicava plano Starter de US$ 20/mês e cobrança por recursos. | Opcional; não é requisito da arquitetura. |
| Bitrise | Planos e add-ons pagos; página consultada mostrava cache gerenciado a partir de US$ 600/mês e outros serviços com preços próprios. | Referência de mercado, não dependência necessária. |
| Docker Desktop | Gratuito para uso pessoal, educação, open-source não comercial e pequenas empresas dentro dos limites publicados; outros usos podem exigir assinatura. | Preferir Docker Engine em hosts Linux de worker e revisar termos do Desktop. |

Links de preços:
- GitHub Actions: https://docs.github.com/en/actions/concepts/billing-and-usage
- GitHub runner rates: https://docs.github.com/en/billing/reference/actions-runner-pricing
- Buildkite: https://buildkite.com/pricing/
- Dagger: https://dagger.io/pricing/
- Bitrise: https://bitrise.io/pricing
- Docker Desktop: https://docs.docker.com/subscription-billing/desktop-license

### Modelo de sustentabilidade recomendado

- **Nível gratuito:** acesso à plataforma, projetos públicos, documentação, tutoriais e execução local/self-hosted; cotas hospedadas limitadas e transparentes.
- **Workers comunitários:** pessoas e organizações podem oferecer capacidade voluntária, com isolamento, registro, reputação e consentimento explícito. Não executar código não confiável em máquinas pessoais sem sandbox forte.
- **Execução hospedada:** quotas por usuário/tenant, filas justas, limites de concorrência, duração e armazenamento; mostrar estimativa antes de tarefas caras.
- **Cache:** reutilizar resultados somente quando chave incluir commit, template, toolchain, dependências e parâmetros relevantes; nunca compartilhar dados privados entre tenants.
- **Retenção:** logs e artefatos com prazo configurável; limpeza segura e política de recuperação.
- **IA:** permitir escolha entre provedores, modelos locais e modo sem IA; limites de tokens, cache e aviso de custo.
- **Financiamento:** doações, patrocínio, grants e contratos opcionais de hospedagem/suporte. Nenhuma modalidade paga pode comprar bypass de segurança ou governança.
- **Transparência:** publicar custos agregados, cotas, uso e política de retenção; não vender dados de projetos.

## 8. NEXORA AI Tutor — Guia Inteligente 3D

O tutor é parte da experiência principal, mas deve ser modular e opcional. O app precisa continuar totalmente utilizável por texto, teclado, toque e leitor de tela.

### Arquitetura do tutor

- **Tutor Orchestrator:** escolhe objetivo pedagógico e nível de detalhe, não idade presumida.
- **Knowledge Base:** documentação versionada da NEXORA, tutoriais aprovados, glossário e procedimentos.
- **Context Adapter:** fornece somente contexto do projeto/tela necessário e autorizado.
- **Speech Adapter:** voz de entrada/saída opcional, com alternativa de texto e legendas.
- **Avatar Renderer:** Three.js + VRM como protótipo web leve; fallback 2D/estático.
- **Guided UI:** destaques e instruções passo a passo; nunca clicar ou executar ação privilegiada sem consentimento.
- **Progress Store:** progresso pedagógico mínimo, controlado pelo usuário e com retenção configurável.

### Requisitos pedagógicos e de acessibilidade

- Linguagem ajustável por preferência e conhecimento; não presumir habilidade pela idade.
- Percursos adequados a diferentes idades, incluindo crianças e adultos mais velhos.
- Explicações curtas com aprofundamento sob demanda, exemplos visuais, prática e revisão.
- Legendas, velocidade de fala, texto ampliado, contraste, foco visível, navegação por teclado/leitor de tela.
- Redução de movimento, modo de baixo consumo e opção sem avatar/voz.
- Não exigir câmera ou microfone; pedir permissão contextual e explicar a finalidade.
- Para menores: conteúdo apropriado, minimização de dados, privacidade por padrão e controles adequados de responsáveis.
- O tutor não pode inventar instruções de interface: respostas operacionais devem derivar da documentação/versão do Studio e mostrar quando não souber.
- Ações com consequências (acessar arquivos, contas, publicar, apagar, gastar ou alterar permissões) permanecem sob as regras do Permission Manager e Approval Center.

### Critérios para protótipo 3D

- Testar WebView Android e navegadores desktop.
- Três níveis: estático/2D, 3D reduzido e 3D completo.
- Alvo de fluidez e consumo definidos por medições em aparelhos de entrada, referência inicial Moto G04s Android 14 e aparelhos adicionais.
- Medir FPS, memória, tempo de carregamento, consumo de bateria e tamanho dos assets.
- Avatar e assets precisam de licença explícita para redistribuição, modificação e uso comercial quando aplicável.
- Não usar rosto, voz ou imagem de pessoa real sem direitos e consentimentos apropriados.

## 9. Critérios de validação e gates de adoção

Nenhuma tecnologia será incorporada apenas por popularidade. Cada adoção deve ter ADR (Architecture Decision Record), prova de conceito e comparação com a solução existente.

### Gate A — Execução Node.js

- CI completa com PostgreSQL real e sandbox Docker real.
- Testes de autenticação e autorização com tokens válidos, expirados, issuer/audience incorretos e worker não autorizado.
- Verificação de tenant isolation e rejeição de actor/tenant fornecidos pelo cliente.
- Testes de commit SHA imutável, ref/ancestralidade, ZIP traversal, symlink e limites de extração.
- Lease, heartbeat, timeout, requeue, cancelamento, idempotência e concorrência.
- Contêiner sem rede por padrão, read-only, não-root, capabilities removidas e limites de recursos.
- Logs redigidos e evidência de resultado persistida.
- Teste de aceitação separado com OIDC real e GitHub App instalada em repositório de teste.
- Nenhum deploy/ativação de produção antes de todos os itens e revisão de segurança.

### Gate B — Android

- Build limpo via Gradle Wrapper e dependências fixadas.
- Testes unitários/instrumentados, lint e validação do manifesto.
- APK verificado com apksigner; package ID, versão e assinatura verificados.
- Instalação e teste em emulador e aparelhos reais, incluindo dispositivo de entrada.
- Relatório de compatibilidade, memória, desempenho e falhas.
- Chaves de release mantidas em secret manager, nunca no Git.

### Gate C — Godot

- Importação headless sem erro.
- Verificação de recursos e dependências.
- Testes automatizados disponíveis e smoke test de execução.
- Exportação Android com templates e SDK compatíveis.
- APK validado e testado em dispositivo.
- Assets/plugins com inventário de licença.

### Gate D — Segurança multi-tenant

- Testes negativos de acesso cruzado.
- Isolamento reforçado para código não confiável (gVisor/Kata ou microVM) antes de execução pública.
- SBOM, scanner de vulnerabilidades e política de atualização.
- Threat model, teste de abuso, rate limits, quotas e resposta a incidentes.
- Auditoria append-only, proteção de segredos e backup/restore testado.

### Gate E — IA Tutor 3D

- Avaliação com usuários de diferentes níveis de familiaridade digital.
- Teste de compreensão e conclusão de tarefas, não apenas satisfação visual.
- Tutoria correta vinculada à versão da interface.
- Funcionamento completo sem avatar, voz ou câmera.
- Testes de acessibilidade, privacidade infantil e desempenho em hardware de entrada.
- Medição de custo por sessão e limites de uso.

### Gate F — Adoção de nova tecnologia

Para qualquer nova dependência, registrar:
- problema mensurável que resolve;
- comparação com implementação atual;
- licença e obrigações;
- dependências e superfície de ataque;
- custo de hospedagem e manutenção;
- migração, rollback e substituição;
- benchmarks e testes de aceitação;
- decisão aprovada e responsável pela manutenção.

## 10. Roteiro de implementação

| Ordem | Entrega | Condição de avanço |
|---|---|---|
| 1 | Validar E2E Node.js atual | CI e aceitação real documentadas |
| 2 | Fechar contratos, fila, scheduler e worker | Testes de falha, lease, identidade e auditoria |
| 3 | GitHub App/OIDC reais em ambiente de teste | Readback e permissões mínimas aprovados |
| 4 | Android worker | APK verificável e teste em aparelho |
| 5 | Godot worker | Exportação e smoke test aprovados |
| 6 | Segurança de execução pública | Sandbox reforçado e threat model revisado |
| 7 | Observabilidade, cache e otimização | Métricas demonstram necessidade e custo-benefício |
| 8 | Tutor pedagógico por texto/voz | Base de conhecimento e UX validadas |
| 9 | Avatar 3D opcional | Desempenho, acessibilidade e licenças aprovados |
| 10 | Ecossistema de workers e provedores | Contratos estáveis e governança comunitária |

## 11. Registro de decisões arquiteturais iniciais

- **ADR-001:** manter o Build Orchestrator próprio como control plane inicial; não migrar para Jenkins/Buildkite.
- **ADR-002:** PostgreSQL como fonte de verdade para estado transacional e auditoria.
- **ADR-003:** GitHub como primeiro adaptador, com interfaces para futuros provedores.
- **ADR-004:** manter workers fora do processo Android e fora do processo do control plane.
- **ADR-005:** Docker é sandbox de desenvolvimento/teste controlado, não isolamento final suficiente para workloads públicos hostis.
- **ADR-006:** adiar Temporal, Dagger Cloud, OPA, SPIFFE/SPIRE e Backstage até benchmarks/complexidade justificarem.
- **ADR-007:** Gradle Wrapper e Godot headless como ferramentas nativas dos respectivos workers.
- **ADR-008:** Three.js + VRM como protótipo de tutor 3D opcional, sujeito a avaliação de desempenho/licenças.
- **ADR-009:** gratuidade da plataforma não equivale a computação hospedada ilimitada; quotas e transparência são obrigatórias.

## 12. Fontes e referências técnicas

### Plataformas e execução
- GitHub Actions billing: https://docs.github.com/en/actions/concepts/billing-and-usage
- GitHub runner pricing: https://docs.github.com/en/billing/reference/actions-runner-pricing
- Buildkite pricing: https://buildkite.com/pricing/
- Bitrise pricing: https://bitrise.io/pricing
- Dagger Engine: https://github.com/dagger/dagger
- Dagger Cloud pricing: https://dagger.io/pricing/
- Temporal: https://github.com/temporalio/temporal
- Jenkins: https://www.jenkins.io/doc/
- Backstage: https://backstage.io/docs/

### Segurança e observabilidade
- OPA: https://www.openpolicyagent.org/docs/latest/
- SPIFFE/SPIRE: https://spiffe.io/docs/latest/
- gVisor: https://gvisor.dev/docs/
- Kata Containers: https://katacontainers.io/
- OpenTelemetry: https://opentelemetry.io/docs/
- Prometheus: https://prometheus.io/docs/

### Android, jogos e tutor
- Gradle: https://docs.gradle.org/current/userguide/
- Android build: https://developer.android.com/build
- Godot command line: https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html
- Three.js: https://threejs.org/docs/
- VRM: https://vrm.dev/
- VRM avatar license metadata: https://vrm.dev/en/vrm/meta/license/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Universal Design for Learning: https://udlguidelines.cast.org/

## 13. Revisão e manutenção deste documento

- Revisar trimestralmente ou quando houver mudança importante de licença, preço, segurança ou suporte.
- Toda mudança de stack deve atualizar a tabela, ADR, SBOM e critérios de validação.
- Preços são referências observadas em 10/12/2026, não cotações nem compromissos comerciais.
- Licenças devem ser revalidadas para versões exatas antes de distribuição.
- Este documento é uma linha de base arquitetural. Não prova implantação, integração, aprovação de testes ou disponibilidade de infraestrutura.
