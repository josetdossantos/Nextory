# NEXORA Security Framework (NSF) — Especificação Técnica

**Status:** revisão técnica concluída — aprovada com ressalvas e decisões registradas  
**Versão:** 0.1.1-reviewed  
**Branch:** `docs/nexora-security-framework-spec`  
**Escopo desta entrega:** especificação; nenhuma funcionalidade executável é declarada como implementada por este documento.

## 1. Objetivo e princípios

O NEXORA Security Framework (NSF) é a camada de segurança e garantia de qualidade que governa os módulos da NEXORA. Deve proteger a plataforma, analisar projetos autorizados, controlar operações, isolar código não confiável e produzir evidências verificáveis sobre testes e artefatos.

O NSF será uma arquitetura própria da NEXORA, com políticas, contratos, coordenação, auditoria, experiência e integração. Não tentará reinventar criptografia, compiladores, bases de vulnerabilidades, assinadores ou kernels de isolamento. Esses recursos serão conectados por adaptadores substituíveis e avaliados por critérios documentados.

### 1.1 Invariantes

1. **Negar por padrão:** ausência, ambiguidade, erro ou indisponibilidade de autorização resulta em bloqueio.
2. **Um único caminho privilegiado:** toda operação com efeito externo passa pelo Permission Manager e pelo Operation Gateway.
3. **Separação de decisão e aplicação:** Permission Manager decide; Operation Gateway aplica a decisão; adaptadores não decidem permissões.
4. **Menor privilégio:** escopo mínimo por ator, capacidade, recurso, operação, tempo e quota.
5. **Aprovação específica:** consentimento é vinculado a uma requisição imutável e não pode ser reutilizado para outra ação.
6. **Inspeção sem execução:** analisar um repositório não executa scripts, hooks, binários, tarefas de build ou dependências dele.
7. **Isolamento por padrão:** código gerado ou de terceiros só executa em ambiente efêmero, limitado e sem credenciais do host.
8. **Evidência antes de conclusão:** resultado de IA, scanner ou teste não é prova sem saída, versão, ambiente e vínculo ao commit/artefato.
9. **Falha fechada:** falha de política, identidade, auditoria obrigatória, scanner exigido ou isolamento bloqueia a operação protegida.
10. **Privacidade:** coletar somente dados necessários, evitar segredos nos logs e documentar retenção.
11. **Agentes sem autoridade implícita:** agentes e modelos podem propor análises e mudanças; não recebem privilégios por sua função ou prompt.
12. **Separação de projetos:** dados, grants, artefatos, cache e relatórios de um projeto não podem vazar para outro.

### 1.2 Escopo e não objetivos

Incluído:
- segurança do próprio NEXORA e dos serviços que executam operações;
- Project Analyzer em modo inicial somente leitura;
- integração de scanners SAST, SCA, segredos, configuração e licenças;
- contratos de permissão, aprovação, auditoria e gateway;
- Testing Lab para orquestrar verificações e reunir evidências;
- proteção da execução, verificação de artefatos e trilha de proveniência;
- interface futura Security Center.

Não incluído nesta fase:
- antivírus universal ou promessa de detectar todo malware;
- root, exploração de sandbox Android ou acesso a dados privados de outros apps;
- execução automática de correções;
- publicação, deploy, assinatura de produção ou alteração de credenciais;
- substituição de GitHub Actions, Gradle, Godot ou do Workflow Manager;
- alteração do Ninja Shobu;
- confiança em pontuação de risco produzida exclusivamente por IA.

## 2. Estado de referência e compatibilidade com o repositório

A especificação deve evoluir a partir da implementação existente, não criar uma segunda governança paralela.

Na branch `main` consultada para esta especificação existem:
- `src/permission-manager.js`: grants em memória, decisão por ator/capacidade/recurso/acesso, expiração e aprovação de uso único;
- `src/operation-gateway.js`: autorização antes de chamar adaptadores e registro do resultado;
- `src/audit-log.js`: eventos em memória e redação básica por nomes de campos;
- testes Node.js para negação por padrão, escopo, expiração, aprovação de escrita, replay, bloqueio do adaptador e redação;
- `docs/SECURITY.md` e `docs/ARCHITECTURE.md` com invariantes já alinhados a esta proposta.

Limitações expressamente documentadas no README atual:
- aprovações são entradas confiáveis em processo;
- não há interface autenticada de consentimento, serviço de aprovação assinado, armazenamento durável nem identidade de produção;
- o núcleo atual é protótipo e não deve ser exposto como fronteira de segurança a chamadores não confiáveis.

A auditoria integrada também identificou governança Kotlin e JavaScript ainda não unificada e auditoria local sem garantias de integridade. A implementação do NSF deverá resolver essas lacunas por etapas, sem presumir que a ponte Android atual seja uma fronteira confiável.

**Regra de compatibilidade:** antes de alterar um módulo, mapear os seus consumidores, contratos e testes. Preservar APIs existentes ou fornecer migração explícita. Não duplicar Permission Manager Android e JavaScript; definir uma autoridade de política e pontos de aplicação verificáveis para cada ambiente.

## 3. Modelo de ameaças

### 3.1 Ativos a proteger

- identidade, sessões, grants, aprovações e credenciais;
- arquivos, código-fonte, histórico, metadados e dados pessoais do usuário;
- isolamento entre projetos, usuários, agentes e execuções;
- integridade de políticas, configuração, ferramentas e adaptadores;
- repositórios, branches, commits, workflows e artefatos;
- APKs, AABs, pacotes, SBOMs, relatórios e proveniência;
- disponibilidade e integridade do serviço de build/teste;
- registros de auditoria e evidências de validação.

### 3.2 Atores e capacidades adversárias

- usuário legítimo que comete erro ou concede escopo excessivo;
- agente de IA induzido por prompt injection;
- conteúdo malicioso em README, issue, comentário, código, nome de arquivo ou saída de ferramenta;
- repositório ou dependência maliciosa;
- pacote comprometido, typosquatting ou script de instalação hostil;
- adaptador, scanner ou serviço externo comprometido ou indisponível;
- atacante remoto tentando explorar API, sessão, webhook ou worker;
- processo concorrente tentando alterar o recurso após a autorização;
- insider ou token de automação com permissões excessivas.

### 3.3 Fronteiras de confiança

1. **Cliente/UI ↔ API:** entrada do cliente é não confiável; não autoriza por si só.
2. **Agente/modelo ↔ ferramentas:** saída de modelo é dado/proposta, nunca política ou credencial.
3. **NEXORA ↔ repositório externo:** arquivos e metadados externos são conteúdo não confiável.
4. **Control plane ↔ worker:** comunicação autenticada, tarefa assinada/identificada, escopo limitado e retorno validado.
5. **Worker ↔ host:** isolamento obrigatório; sem socket Docker, diretórios do host ou credenciais montadas.
6. **NEXORA ↔ scanner/provedor:** saída é não confiável até validar schema, origem, versão e vínculo ao alvo.
7. **Build ↔ artefato:** artefato só é confiável após digest, origem, assinatura/proveniência e verificações definidas.

### 3.4 Análise STRIDE e mitigação

| Categoria | Cenário | Controles obrigatórios |
|---|---|---|
| Spoofing | agente ou usuário falsifica identidade | autenticação, identidade de serviço, tokens curtos, audience/issuer, sessão validada |
| Tampering | altera grant, política, log, commit ou artefato | versionamento, assinatura, digest, armazenamento protegido, verificação pós-operação |
| Repudiation | ação sem evidência ou ator | auditoria correlacionada, timestamp confiável, IDs, decisão e resultado |
| Information disclosure | segredo em log, prompt, SBOM ou relatório | redaction em profundidade, classificação, minimização, controle de acesso e retenção |
| Denial of service | scanner/build consome recursos | quotas, timeout, rate limit, limites de saída, cancelamento seguro e filas |
| Elevation of privilege | agente usa adaptador com escopo maior | deny-by-default, gateway único, capabilities explícitas, revalidação e isolamento |

### 3.5 Casos de abuso que devem ser testados

- prompt injection em README pede para revelar variáveis de ambiente;
- projeto A tenta ler cache, artefato ou arquivo de projeto B;
- agente de análise tenta chamar operação de escrita ou execução;
- grant válido para um caminho é usado em outro caminho ou repositório;
- aprovação expirada, revogada, repetida ou alterada é reutilizada;
- caminho com `../`, symlink ou Unicode confuso escapa do diretório autorizado;
- dependência executa código durante instalação ou build;
- worker tenta acessar rede, metadata service, host socket ou credencial;
- scanner retorna JSON inválido, relatório gigante ou resultado forjado;
- commit muda entre análise, aprovação e execução;
- log recebe token em texto, nested object, stack trace ou stdout;
- artefato é substituído depois do teste ou assinatura;
- serviço de política/auditoria cai e o sistema continua executando;
- webhook repetido ou fora de ordem dispara ação duplicada.

### 3.6 Critérios de risco

Usar níveis já adotados em `docs/SECURITY.md`:
- **R0:** leitura de informação pública.
- **R1:** leitura de recurso explicitamente selecionado e autorizado.
- **R2:** alteração reversível em branch/escopo designado; aprovação explícita.
- **R3:** execução de código, instalação de pacote, acesso a dispositivo ou ação com efeitos relevantes; isolamento e aprovação explícita.
- **R4:** exclusão, credenciais, dados pessoais, publicação, deploy, gasto ou operação irreversível; aprovação ação a ação e possibilidade de proibição por política.

Risco desconhecido sobe de nível até ser esclarecido. Classificação sugerida por IA nunca reduz o risco definido por política determinística.

## 4. Arquitetura lógica

### 4.1 Componentes

**Security Core**
- catálogo de capacidades e recursos;
- normalização e validação de requisições;
- classificação determinística de risco;
- correlação de request, job, commit e artifact;
- contratos de erro e políticas de falha fechada.

**Identity & Session Adapter**
- valida identidade de usuário e serviço;
- resolve ator, sessão, organização/projeto e origem;
- emite contexto autenticado de curta duração;
- não armazena segredos de provedor no contexto de projeto.

**Permission Manager (PDP)**
- ponto de decisão de política;
- avalia ator, capacidade, recurso, acesso, finalidade, risco, grant, aprovação, quota, expiração e versão de política;
- emite decisão estruturada, explicável e vinculada ao hash da requisição;
- não executa adaptadores.

**Operation Gateway (PEP)**
- único ponto de aplicação para operações privilegiadas;
- valida novamente decisão e escopo no momento da execução;
- resolve apenas adaptadores allowlisted;
- aplica timeout, quotas, limites e idempotência;
- registra tentativa, bloqueio, execução e pós-condição;
- rejeita chamadas diretas de agentes e módulos a adaptadores privilegiados.

**Consent & Approval Service**
- apresenta alvo, ação, motivo, dados acessados, efeitos, reversibilidade e duração;
- registra aprovação vinculada à requisição canônica;
- revoga e expira aprovações;
- fornece atestado verificável ao Permission Manager;
- nunca interpreta um “sim” genérico anterior como autorização universal.

**Policy & Risk Engine**
- políticas versionadas como código;
- regras determinísticas e testes de política;
- mapeamento de capacidade, risco e exigência de aprovação;
- OPA pode ser avaliado como adaptador de policy engine; não é requisito obrigatório nem autoridade fora do Permission Manager.

**Audit & Evidence Service**
- eventos estruturados, correlacionados e minimizados;
- trilha append-only quando suportada pelo armazenamento;
- proteção contra alteração e política de retenção;
- registra decisão, aprovação, execução, scanner, ambiente, commit, digest e verificação;
- falha de auditoria obrigatória impede operações privilegiadas.

**Project Analyzer**
- descoberta de tipo de projeto e inventário;
- inspeção estática somente leitura;
- análise de linguagens, frameworks, manifests, lockfiles, permissões, scripts e configuração;
- coordenação de scanners por adaptadores;
- achados normalizados com evidências, confiança, severidade e localização;
- nunca executa scripts do projeto na fase de análise.

**Security Scanner Adapters**
- SAST: CodeQL, Semgrep ou ferramentas equivalentes;
- SCA: Dependency-Check, Trivy ou scanners de ecossistema;
- secrets: detectores especializados e regras locais;
- IaC/configuração: Trivy e validadores específicos;
- licenças: inventário e regras de política;
- APK/AAB: inspeção de manifesto, permissões, componentes, assinatura, digest e dependências;
- scanners devem ser substituíveis, versionados e isolados.

**Testing Lab**
- define planos de teste por tipo de projeto e risco;
- agenda testes unitários, integração, API, UI, segurança, compatibilidade, performance e regressão;
- recebe somente execução autorizada pelo Gateway;
- coleta resultados e normaliza evidências;
- não marca teste como aprovado se não foi executado ou se a saída é incompleta.

**Execution Guard**
- provisiona workers efêmeros;
- aplica sandbox, identidade de tarefa, limites de CPU/memória/tempo/disco/output;
- rede desabilitada por padrão e allowlist por tarefa;
- sem credenciais do host, secrets de assinatura ou acesso amplo ao filesystem;
- avalia VM, gVisor, Kata ou isolamento equivalente para workloads não confiáveis; Docker isoladamente não deve ser tratado como fronteira suficiente para código hostil.

**Artifact Verifier**
- calcula digest;
- confere assinatura, identidade do assinante e política;
- valida proveniência e vínculo com commit/workflow;
- compara artefato testado com artefato entregue;
- produz relatório de verificação e SBOM quando aplicável.

**Security Center**
- apresenta postura, achados, riscos, permissões, aprovações, execuções, relatórios e artefatos;
- oferece explicação e revisão humana;
- UI não substitui autorização server-side.

### 4.2 Fluxo obrigatório

`request → authenticate → normalize → resolve target → classify risk → policy decision → consent if required → gateway revalidation → isolated adapter/worker → postcondition checks → audit/evidence → response`

Qualquer falha antes da execução resulta em bloqueio. Falha durante execução resulta em estado explícito `failed`, `timed_out`, `cancelled` ou `verification_failed`, nunca em sucesso implícito.

### 4.3 Topologia inicial

Começar como **monólito modular** no núcleo existente, com interfaces e dependências unidirecionais. Separar serviços somente quando isolamento, escala ou operação justificar. Workers de execução devem ser processos/ambientes separados desde o início, mesmo que o control plane seja inicialmente pequeno.

Não introduzir uma nova fila, banco, linguagem ou serviço sem ADR e comparação com as tecnologias já existentes no repositório.

## 5. Contratos e interfaces

Os exemplos são contratos conceituais; a implementação deverá escolher schemas validados (por exemplo JSON Schema/Zod) e gerar tipos sem divergência.

### 5.1 OperationRequest

```ts
type Access = "read" | "write" | "execute";
type Risk = "R0" | "R1" | "R2" | "R3" | "R4";

interface OperationRequest {
  id: string;                 // UUID único e idempotente
  actor: { id: string; type: "user" | "service" | "agent" };
  sessionId: string;
  projectId: string;
  capability: string;         // ex.: project.analyze
  resource: ResourceRef;      // URI tipada e normalizada
  access: Access;
  purpose: string;
  risk: Risk;                  // validado pelo servidor
  requestHash: string;         // hash de forma canônica
  policyVersion: string;
  approvalId?: string;
  createdAt: string;
  expiresAt: string;
}
```

Não confiar em `risk`, `actor`, `projectId` ou `resource` enviados pelo cliente sem resolver e validar no servidor.

### 5.2 PermissionDecision

```ts
interface PermissionDecision {
  decisionId: string;
  requestId: string;
  requestHash: string;
  allowed: boolean;
  code:
    | "AUTHORIZED" | "APPROVAL_REQUIRED" | "PERMISSION_DENIED"
    | "SCOPE_MISMATCH" | "EXPIRED" | "REVOKED"
    | "POLICY_UNAVAILABLE" | "INVALID_REQUEST";
  policyVersion: string;
  matchedGrantId?: string;
  approvalRequired: boolean;
  obligations: string[];       // sandbox, network:none, output cap...
  reasonCode: string;           // explicação segura, sem segredo
  decidedAt: string;
  expiresAt: string;
}
```

Decisão deve ser vinculada ao hash da requisição e ter validade curta. Gateway verifica novamente grant, aprovação, revogação e hash antes do adapter.

### 5.3 PermissionGrant

Campos mínimos: `grantId`, `subjectId`, `projectId`, `capability`, `resourcePattern` normalizado, `access`, `constraints`, `issuedBy`, `issuedAt`, `expiresAt`, `revokedAt`, `policyVersion`. Grants são explícitos, revogáveis e não herdam escopo mais amplo implicitamente.

### 5.4 ApprovalAttestation

Campos mínimos: `approvalId`, `requestId`, `requestHash`, `approverId`, `approvedActionSummary`, `resourceScope`, `approvedAt`, `expiresAt`, `nonce`, `signature/keyId` ou atestado equivalente emitido por serviço confiável. Aprovação deve ser de uso único para operações de escrita/execução sensíveis; replay é bloqueado.

### 5.5 Gateway interface

```ts
interface OperationGateway {
  execute<TInput, TOutput>(
    request: OperationRequest,
    input: TInput
  ): Promise<OperationResult<TOutput>>;
}
```

O Gateway deve:
- resolver adaptador por catálogo allowlisted;
- validar schema de entrada e saída;
- conferir política antes e imediatamente durante a operação;
- limitar tempo, tamanho de saída e concorrência;
- aplicar idempotency key em operações repetíveis;
- não encaminhar tokens do usuário a adaptadores que não os necessitam;
- gravar evento de início e término;
- verificar pós-condições declaradas pelo adaptador;
- sanitizar erro e output antes de retornar ao cliente.

### 5.6 Scanner adapter

```ts
interface ScannerAdapter {
  id: string;
  version(): Promise<string>;
  capabilities(): ScannerCapability[];
  scan(input: {
    target: ReadonlyProjectSnapshot;
    profile: "baseline" | "deep";
    limits: ScanLimits;
  }): Promise<ScannerReport>;
}
```

O adaptador recebe snapshot imutável ou diretório de leitura. Não recebe credenciais, write access nem permissão de rede salvo necessidade explicitamente aprovada.

### 5.7 Finding normalizado

Campos: `findingId`, `projectId`, `snapshotDigest`, `scannerId`, `scannerVersion`, `ruleId`, `category`, `severity`, `confidence`, `title`, `description`, `location`, `evidenceDigest`, `remediation`, `references`, `firstSeenAt`, `status`. Não armazenar trechos com segredos; evidência sensível deve ser redigida.

### 5.8 TestRun e ArtifactAttestation

TestRun deve registrar `runId`, commit/snapshot, plano, comandos permitidos, worker image digest, versão das ferramentas, limites, início/fim, exit code, status, logs redigidos e anexos com digest. ArtifactAttestation deve vincular digest, commit, workflow, builder identity, SBOM, assinatura, proveniência e verificações concluídas.

## 6. Catálogo inicial de permissões

| Capacidade | Acesso | Risco base | Aprovação |
|---|---|---:|---|
| `project.metadata.read` | read | R0/R1 | conforme escopo |
| `project.files.read` | read | R1 | grant explícito |
| `project.analyze` | execute lógico/read-only | R1/R2 conforme scanner | grant; sem execução de código |
| `security.report.read` | read | R1 | grant explícito |
| `test.plan.read` | read | R1 | grant explícito |
| `test.execute` | execute | R3 | aprovação e sandbox |
| `dependency.resolve` | execute/rede | R3 | aprovação, allowlist e cache controlado |
| `build.request` | execute | R3 | aprovação e worker isolado |
| `artifact.read` | read | R1 | grant explícito |
| `artifact.sign` | execute | R4 | política especial; chave fora do worker |
| `project.patch.propose` | write proposal | R2 | aprovação para aplicar |
| `project.patch.apply` | write | R2/R3 | aprovação específica, diff e rollback |
| `system.diagnose` | read/execute | R1/R3 | depende de fonte e escopo |
| `system.repair` | write/execute | R4 | aprovação por ação |
| `security.policy.admin` | write | R4 | administrador autenticado e auditoria reforçada |

A análise somente leitura pode ser concedida separadamente de teste e build. Nunca conceder `test.execute` apenas porque `project.analyze` foi autorizado.

### 6.1 Regras de autorização

- negar quando identidade, sessão, projeto ou recurso não forem resolvidos;
- negar wildcard amplo e caminhos ambíguos;
- canonicalizar caminhos e rejeitar traversal/symlink escape;
- conferir propriedade e escopo do projeto no servidor;
- grant não equivale a aprovação para operação de alto risco;
- aprovação não substitui grant;
- revalidar no momento da execução;
- revogação deve ter efeito nas próximas chamadas e nas execuções canceláveis;
- nenhuma chamada a adaptador privilegiado fora do Gateway;
- política indisponível, erro de assinatura ou auditoria indisponível = negar;
- decisões devem explicar código e motivo sem revelar dados sensíveis.

## 7. Project Analyzer — requisitos

### 7.1 Objetivo

Criar um inventário reproduzível e uma avaliação de segurança/qualidade do projeto selecionado pelo usuário, sem modificar nem executar o projeto.

### 7.2 Pipeline de análise

1. Receber seleção e autorização do projeto.
2. Criar snapshot identificado por commit/digest.
3. Detectar tipo de projeto por arquivos e conteúdo, sem executar scripts.
4. Inventariar arquivos, linguagens, manifests, lockfiles e ferramentas declaradas.
5. Aplicar limites de profundidade, tamanho, quantidade de arquivos e tempo.
6. Detectar segredos com redação imediata e sem persistir valor.
7. Analisar dependências diretas/transitivas e versões declaradas.
8. Analisar código/configuração/IaC com scanners selecionados.
9. Avaliar permissões Android/APK quando o artefato foi fornecido e autorizado.
10. Consolidar achados, duplicatas, severidade, confiança e evidências.
11. Produzir relatório com limitações, scanners não executados e recomendações.
12. Auditar a análise e vincular relatório ao snapshot.

### 7.3 Detectores e perfis

- **Inventário:** linguagens, diretórios, entrypoints, manifests, lockfiles, CI e scripts declarados.
- **SAST:** padrões de vulnerabilidade e análise semântica quando suportada.
- **SCA:** CVEs, versões, dependências transitivas e estado de manutenção quando disponível.
- **Secrets:** tokens, chaves, credenciais e material sensível; somente metadados/redacted match no relatório.
- **Configuração/IaC:** permissões excessivas, configurações inseguras, containers, workflows e manifests.
- **Licenças:** inventário, obrigações e conflitos com política do projeto; não emitir parecer jurídico.
- **Android:** permissões declaradas, exported components, deep links, network security config, assinatura e digest; não alegar acesso a dados privados de outros apps.
- **Documentação:** detectar documentação ausente/desatualizada e divergência com manifests; conteúdo é não confiável.

Perfis:
- `baseline`: inventário e verificações rápidas de baixo custo;
- `deep`: scanners adicionais e análise mais demorada, com limites maiores e autorização adequada.

### 7.4 Saída

Relatório deve conter: projeto e snapshot, data, perfil, ambiente, scanners e versões, achados, severidade, confiança, arquivos/linhas, evidência redigida, recomendações, verificações ignoradas, limitações e digest do relatório.

### 7.5 Segurança do analisador

- nunca rodar `npm install`, Gradle, Gradle Wrapper, scripts, hooks, Makefile, plugin ou binário do projeto durante inspeção;
- parser e scanner devem rodar sem privilégios;
- arquivos compactados devem ser verificados contra zip-slip, bombas de descompressão, symlinks e tamanho excessivo;
- limitar número e tamanho de arquivos;
- neutralizar nomes de arquivos e conteúdo ao renderizar na UI;
- resultados de scanners são dados não confiáveis;
- não enviar código a serviços externos sem consentimento explícito e informação sobre destino/retensão;
- scanner que falha gera estado `incomplete`, não relatório limpo.

## 8. Testing Lab — requisitos

### 8.1 Tipos de teste

- unitário e contrato;
- integração entre módulos;
- API e autorização;
- UI e acessibilidade;
- SAST, SCA, secrets e configuração;
- regressão;
- compatibilidade Android/versões/dispositivos;
- performance e estabilidade;
- recuperação e rollback;
- verificação de artefato, assinatura, SBOM e proveniência.

### 8.2 Estados de execução

`queued`, `authorized`, `running`, `passed`, `failed`, `incomplete`, `blocked`, `timed_out`, `cancelled`, `verification_failed`.

Não mapear `incomplete`, `skipped` ou `blocked` para `passed`. Resultado de suíte exige que todos os testes obrigatórios estejam concluídos e que os artefatos de evidência sejam legíveis e vinculados ao commit.

### 8.3 Evidência obrigatória

Cada execução registra:
- run ID e request ID;
- projeto, commit/snapshot e branch;
- plano e versão dos testes;
- comando lógico ou operação executada;
- worker image digest e ambiente;
- versões de runtime, SDK e ferramentas;
- limites de CPU, memória, tempo, rede e disco;
- timestamps, exit code e status;
- logs redigidos e relatórios;
- digest de cada anexo;
- verificação pós-execução e evento de auditoria.

### 8.4 Matriz mínima de testes do NSF

- teste unitário de política para allow/deny;
- teste de contrato entre Manager e Gateway;
- tentativa de bypass direto de adapter;
- expiração, revogação e replay de grant/aprovação;
- request hash alterado após aprovação;
- escopo de projeto e caminho incompatível;
- traversal, symlink, Unicode e arquivo compactado malicioso;
- prompt injection em arquivos e comentários;
- secret em stdout, nested JSON e stack trace;
- scanner indisponível ou output inválido;
- worker sem rede/credenciais e com limites aplicados;
- cross-project isolation;
- concorrência/revogação durante execução;
- commit alterado após análise;
- digest de artefato alterado;
- auditoria indisponível e tentativa de fail-open;
- regressão após correção;
- acessibilidade e segurança do Security Center.

## 9. Execution Guard e supply chain

### 9.1 Isolamento

- worker efêmero por job ou grupo estritamente isolado;
- identidade de serviço específica por tarefa;
- filesystem de entrada somente leitura e diretório de saída separado;
- sem montar diretório pessoal, socket do host, Docker socket ou secrets de produção;
- rede desabilitada por padrão; destinos permitidos explicitamente;
- limites de CPU, memória, processos, tempo, disco e saída;
- destruir worker após a tarefa e preservar somente artefatos aprovados;
- logs sem variáveis de ambiente ou segredos;
- cancelar tarefas que ultrapassem limites.

A tecnologia de isolamento será selecionada após threat model e protótipo comparativo. Avaliar VM/Kata/gVisor para código realmente não confiável. Não classificar container comum como isolamento forte contra escape de kernel.

### 9.2 Dependências e SBOM

- gerar SBOM em CycloneDX ou SPDX, conforme compatibilidade;
- registrar dependências diretas/transitivas e versões;
- associar SBOM ao digest do artefato;
- aplicar política de vulnerabilidade e licença;
- registrar fonte, lockfile e versão do resolver;
- não instalar dependências em análise estática;
- quando build exigir resolução de rede, usar allowlist e cache controlado.

### 9.3 Assinatura e proveniência

- digest identifica conteúdo; não prova autoria nem confiança;
- assinatura verifica integridade e identidade do signatário segundo política;
- proveniência registra como, onde, quando e por quem/qual builder o artefato foi produzido;
- avaliar Sigstore Cosign e SLSA/in-toto como padrões e ferramentas;
- chave de produção permanece fora de workers e do Git;
- verificar assinatura, certificado/identidade, digest e proveniência antes de distribuir;
- garantir que o artefato entregue seja exatamente o artefato testado.

## 10. Auditoria, observabilidade e dados

### 10.1 Evento mínimo

`eventId`, `timestamp`, `requestId`, `jobId`, `actorRef`, `projectRef`, `capability`, `resourceRef`, `risk`, `policyVersion`, `decision`, `approvalRef`, `adapterId`, `workerRef`, `startedAt`, `endedAt`, `outcome`, `verification`, `artifactDigests`.

Não registrar conteúdo de segredo, token, senha, chave privada, dados pessoais desnecessários ou código completo por padrão.

### 10.2 Integridade e retenção

- armazenamento append-only quando disponível, com controle de escrita;
- encadeamento de hashes ou assinatura de lotes como detecção de adulteração, sem alegar inviolabilidade absoluta;
- rotação e limite de tamanho;
- acesso auditado e restrito;
- política de retenção e exclusão por categoria;
- backups protegidos;
- sincronização temporal e registro de fonte do relógio;
- exportação com digest e redação.

### 10.3 Privacidade

Antes de enviar código/relatório a scanner hospedado, informar fornecedor, finalidade, conteúdo transmitido, retenção e região quando conhecida. Preferir análise local para segredos e dados privados. Consentimento de análise não autoriza compartilhamento externo.

## 11. Ferramentas e padrões a avaliar

A NEXORA controla os contratos e a política; ferramentas externas são adaptadores.

| Necessidade | Candidatos | Papel no NSF |
|---|---|---|
| Práticas seguras de desenvolvimento | NIST SSDF | referência de processo e ciclo de vida |
| Requisitos de segurança | OWASP ASVS | catálogo de controles verificáveis |
| Maturidade de segurança | OWASP SAMM | roadmap e avaliação de maturidade |
| SAST | CodeQL, Semgrep | análise de código |
| SCA e configuração | Trivy, OWASP Dependency-Check | vulnerabilidades, dependências e configuração |
| Políticas como código | OPA | avaliação declarativa opcional |
| SBOM | CycloneDX, SPDX | inventário de componentes |
| Assinatura | Sigstore Cosign | assinatura e verificação |
| Proveniência | SLSA, in-toto | evidência da cadeia de build |
| Isolamento | VM, Kata, gVisor | execução isolada conforme ameaça |

Critérios para selecionar adaptador: manutenção ativa, licença, cobertura de linguagens, formato de saída, execução offline, consumo de recursos, suporte Android/CI, capacidade de pin de versão, CVE conhecida na própria ferramenta, privacidade, custo e facilidade de substituição.

Não instalar todas as ferramentas na primeira entrega. Começar com um baseline mínimo, registrar versões e justificar cada integração.

## 12. CI/CD e governança de mudanças

- criar workflow NSF separado dos workflows do Workflow Manager e Android;
- executar em pull request da branch NSF, sem depender apenas de filtros que só aceitam PR com base `main` quando houver PRs encadeados;
- validar formatação/schema, testes unitários, testes negativos e dependências;
- aplicar permissões mínimas do GitHub Actions;
- fixar actions por SHA quando viável;
- não expor secrets a forks ou jobs de análise de código não confiável;
- separar job de análise de job de publicação/assinatura;
- evitar concorrência que cancele builds válidos sem necessidade;
- preservar artefatos de teste com retenção limitada;
- não criar nem disparar workflows de execução sensível durante a fase documental.

### 12.1 Branches e entregas

Sequência proposta:
1. `docs/nexora-security-framework-spec`: esta especificação e sua revisão.
2. `feat/nexora-security-core`: hardening incremental do Permission Manager, Gateway, policy, approval e audit.
3. `feat/nexora-project-analyzer`: análise read-only e adaptadores iniciais.

Cada branch parte de base explicitamente registrada e contém apenas o escopo correspondente. A branch do Project Analyzer depende dos contratos aprovados do Security Core, mas não precisa alterar Workflow Manager ou Ninja Shobu. Integração somente por PR revisado e testes de contrato.

## 13. Plano de implementação

### Fase 0 — Especificação e revisão
- revisar este documento contra código atual e branches existentes;
- aprovar decisões de arquitetura e ameaças;
- criar ADRs para persistência, identidade, policy engine, scanner e isolamento;
- definir schemas e critérios de aceite finais.

**Saída:** especificação aprovada, contratos versionados e lista de gaps.

### Fase 1 — Security Core
- mapear Permission Manager JavaScript e Kotlin e consumidores;
- consolidar contratos e um ponto de decisão por ambiente;
- introduzir identidade autenticada e armazenamento persistente para grants;
- aprovação verificável, específica, expirada, revogável e anti-replay;
- gateway com revalidação, catálogo allowlisted, timeout e idempotência;
- auditoria estruturada, redação, correlação e falha fechada;
- testes de bypass, escopo, concorrência e revogação.

**Saída:** núcleo testado sem alegação de produção até revisão de segurança independente e deployment hardening.

### Fase 2 — Project Analyzer
- snapshot read-only e detecção de projeto;
- inventário e análise de manifests/lockfiles;
- secret scanning e SCA inicial;
- relatório normalizado e auditado;
- limites de recursos e testes de arquivos maliciosos;
- integração de SAST/configuração após baseline estável.

**Saída:** relatório reproduzível para repositório selecionado, sem executar scripts.

### Fase 3 — Testing Lab
- contratos de TestPlan/TestRun;
- execução de testes unitários e de contrato em worker isolado;
- evidências, logs redigidos e estado incompleto explícito;
- regressão e testes de segurança do NSF.

### Fase 4 — Execution Guard e Artifact Verifier
- comparar tecnologias de isolamento;
- worker efêmero, rede restrita e limites;
- SBOM, digest, assinatura e proveniência;
- vincular build, teste e artefato entregue.

### Fase 5 — Security Center e integrações
- UI para achados, permissões, aprovações e evidências;
- integração controlada com Workflow Manager;
- suporte a análise de APK e testes de compatibilidade Android;
- nenhuma alteração automática sem consentimento e revisão.

## 14. Critérios de aceite

### 14.1 Especificação
- [ ] ativos, atores, trust boundaries e ameaças documentados;
- [ ] STRIDE e casos de abuso mapeados a controles/testes;
- [ ] interfaces, schemas, erros e versionamento definidos;
- [ ] permissões, riscos, aprovação e revogação definidos;
- [ ] scanners, isolamento, dados e supply chain avaliados;
- [ ] decisões pendentes registradas como ADR, sem escolhas implícitas;
- [ ] plano de migração do código atual sem duplicar autoridade.

### 14.2 Security Core
- [ ] nenhuma operação privilegiada alcança adapter sem decisão permitida;
- [ ] bypass direto é impossível por contrato e arquitetura;
- [ ] grants e aprovações são autenticados, scoped, expirados e revogáveis;
- [ ] replay, request hash divergente e mudança de escopo são negados;
- [ ] revogação é revalidada no Gateway;
- [ ] falha de política/auditoria resulta em deny;
- [ ] logs e erros não expõem segredos;
- [ ] isolamento entre projetos é testado;
- [ ] todos os caminhos permitidos e negados possuem testes;
- [ ] testes são reproduzíveis e CI concluída com sucesso.

### 14.3 Project Analyzer
- [ ] somente arquivos autorizados do snapshot são lidos;
- [ ] nenhum script, build ou dependência do projeto é executado;
- [ ] traversal, symlink, zip bomb e limites são tratados;
- [ ] scanners e versões aparecem no relatório;
- [ ] findings possuem evidência e localização verificáveis;
- [ ] segredos são redigidos antes de persistência/exportação;
- [ ] falha de scanner gera `incomplete`, nunca “sem vulnerabilidades”;
- [ ] relatório vincula snapshot e digest;
- [ ] análise externa exige consentimento específico.

### 14.4 Testing Lab e artefatos
- [ ] teste não executado não é marcado como aprovado;
- [ ] saída é limitada, redigida e ligada a run/commit;
- [ ] worker não recebe secrets de produção;
- [ ] recursos e rede obedecem política;
- [ ] artefato testado é o mesmo artefato verificado/entregue;
- [ ] assinatura e proveniência são verificadas segundo política.

### 14.5 Segurança operacional
- [ ] threat model revisado em mudanças de fronteira;
- [ ] dependências e imagens de worker são fixadas e monitoradas;
- [ ] plano de resposta a incidente e revogação existe;
- [ ] retenção, exclusão e backup documentados;
- [ ] não há alegações de antivírus universal ou compatibilidade não testada.

## 15. Riscos residuais e decisões em aberto

As decisões de arquitetura iniciais foram registradas em `docs/security/ARCHITECTURAL-DECISIONS.md`. A aprovação desta especificação é uma aprovação técnica do escopo e dos contratos para iniciar a implementação incremental; não é certificação de segurança, aprovação de produção nem substitui revisão humana do PR.

1. **Identidade:** decidir se a primeira versão usa identidade local autenticada, OIDC ou serviço já existente no repositório. Não inventar uma nova autoridade de identidade sem mapear a existente.
2. **Persistência:** escolher SQLite/PostgreSQL ou armazenamento atual após inspeção de serviços e requisitos de implantação.
3. **Policy engine:** comparar regras internas tipadas com OPA; não adicionar OPA apenas por popularidade.
4. **Workers:** prototipar VM/Kata/gVisor versus ambiente atual; medir segurança, custo e operação.
5. **Scanners:** selecionar baseline de linguagens do repositório e licenças/custos.
6. **Android bridge:** definir origem confiável, superfície mínima e estratégia de convergência entre Kotlin e núcleo.
7. **Auditoria:** definir retenção, proteção de integridade e modelo de exportação.
8. **Dados externos:** definir se código pode sair do ambiente e como o consentimento é registrado.

Cada decisão deve gerar ADR com contexto, opções, decisão, consequências, ameaça tratada e plano de migração.

## 16. Referências normativas e técnicas

- NIST Secure Software Development Framework (SSDF), SP 800-218: https://csrc.nist.gov/pubs/sp/800/218/final
- OWASP Application Security Verification Standard (ASVS): https://owasp.org/www-project-application-security-verification-standard/
- OWASP Software Assurance Maturity Model (SAMM): https://owaspsamm.org/
- CodeQL code scanning: https://codeql.github.com/docs/
- Semgrep documentation: https://semgrep.dev/docs/
- Trivy documentation: https://trivy.dev/latest/docs/
- OWASP Dependency-Check: https://owasp.org/www-project-dependency-check/
- Open Policy Agent: https://www.openpolicyagent.org/docs/
- CycloneDX: https://cyclonedx.org/specification/overview/
- Sigstore Cosign: https://docs.sigstore.dev/cosign/
- SLSA: https://slsa.dev/spec/
- gVisor: https://gvisor.dev/docs/

Estas referências são bases para avaliação; não significam que todas as ferramentas estejam instaladas, configuradas ou aprovadas para uso no NEXORA.
