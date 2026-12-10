# NEXORA — Plano de Trabalho Rastreável

- **Status:** plano de execução proposto; todas as tarefas começam como `BACKLOG` até que evidências verificáveis sejam anexadas.
- **Versão:** 1.0
- **Data:** 10 de dezembro de 2026
- **Documento-base:** [NEXORA_ARCHITECTURE_AND_INTEGRATION_PLAN.md](./NEXORA_ARCHITECTURE_AND_INTEGRATION_PLAN.md)
- **Branch de trabalho:** `feat/nexora-build-center-agent-manager`
- **Regra de integridade:** documentação, código preparado, teste executado e teste aprovado são estados distintos. Nunca marcar uma tarefa como concluída sem evidência.

## 1. Como acompanhar

### Estados permitidos

| Estado | Significado |
|---|---|
| `BACKLOG` | Ainda não iniciada. |
| `READY` | Dependências satisfeitas e escopo definido. |
| `IN_PROGRESS` | Trabalho em andamento. |
| `BLOCKED` | Impedida; registrar motivo e responsável pela remoção do bloqueio. |
| `IN_REVIEW` | Implementação e evidências aguardam revisão. |
| `PASS` | Critérios de aceitação cumpridos e evidências verificadas. |
| `FAIL` | Teste executado e falhou; abrir correção vinculada. |
| `DEFERRED` | Adiada por falta de necessidade demonstrada ou prioridade. |

### Evidência mínima por tarefa

Toda tarefa técnica deve registrar, conforme aplicável:

1. ID da tarefa e commit SHA completo.
2. Arquivos/componentes alterados.
3. Comando ou workflow executado e ambiente/versões.
4. Resultado integral ou link para logs do CI.
5. Relatório de testes, cobertura quando pertinente e artefatos gerados.
6. Hash/checksum de artefatos e SBOM quando houver distribuição.
7. Resultado esperado versus observado.
8. Revisor e data da validação.
9. Limitações conhecidas e itens ainda não testados.

Capturas de tela isoladas não substituem logs, resultados automatizados ou hashes. Segredos, tokens, chaves privadas e dados pessoais nunca devem aparecer nas evidências.

### Regras de dependência

- Uma tarefa só passa para `READY` quando suas dependências estiverem em `PASS`, salvo exceção documentada para trabalho independente.
- Um gate de fase só passa quando todos os critérios obrigatórios estiverem aprovados.
- Uma falha bloqueia somente os itens dependentes; não deve ser escondida por um status agregado.
- Reexecuções devem preservar histórico e identificar o commit testado.
- Nenhum gate autoriza automaticamente merge, release, publicação, deploy ou ativação de produção. Essas ações exigem autorização própria.

## 2. Visão geral das fases

| Fase | Resultado verificável | Dependência principal | Gate |
|---|---|---|---|
| F0 — Preparação e baseline | Inventário, ambiente e matriz de rastreabilidade | Nenhuma | G0 |
| F1 — Execução Node E2E | Fluxo Node validado em CI com PostgreSQL e sandbox | G0 | G1 |
| F2 — Contratos, fila e scheduler | Execução resiliente e auditável sob falhas | G1 | G2 |
| F3 — Integração real de identidade e GitHub | Aceitação com OIDC e GitHub App reais em ambiente de teste | G1, G2 | G3 |
| F4 — Worker Android | APK reproduzível, verificável e testado | G2, G3 | G4 |
| F5 — Worker Godot | Projeto importado, exportado e executado em smoke test | G2, G3 | G5 |
| F6 — Segurança para workloads não confiáveis | Modelo de ameaça e isolamento reforçado aprovados | G1–G5 conforme escopo | G6 |
| F7 — Observabilidade, cache e custos | Métricas provam gargalo e benefício das otimizações | G1, G2 | G7 |
| F8 — Tutor por texto/voz | Tutoria contextual correta e acessível | Base documental e APIs estáveis | G8 |
| F9 — Avatar 3D opcional | Protótipo aprovado em desempenho, acessibilidade e licença | G8 | G9 |
| F10 — Ecossistema de workers/provedores | Contratos interoperáveis e governança comunitária | G2, G3, G6, G7 | G10 |

As fases podem ter tarefas independentes em paralelo, mas os gates e dependências não podem ser ignorados.

---

## 3. F0 — Preparação e baseline

**Objetivo:** saber exatamente o que existe, o que funciona e o que ainda não foi demonstrado.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F0-01 | Inventariar serviços, módulos, workflows e branches relevantes | — | Inspeção do repositório e workflows ativos | Inventário com caminhos, commits e responsáveis |
| F0-02 | Mapear cada critério do documento de arquitetura para uma tarefa deste plano | F0-01 | Revisão de cobertura: nenhum critério sem ID ou justificativa de exclusão | Matriz critério → tarefa → teste → evidência |
| F0-03 | Registrar baseline de CI, testes existentes e falhas conhecidas | F0-01 | Executar workflows aplicáveis sem alterar resultados | URLs de runs, SHA testado, logs e status |
| F0-04 | Registrar ambientes e versões fixadas | F0-01 | Verificar versões de Node, PostgreSQL, Gradle, SDK, Godot e imagens utilizadas | Relatório de versões e arquivos de pinning |
| F0-05 | Criar modelo de relatório de validação e ADR | F0-02 | Revisão por checklist de completude | Templates versionados |

**Gate G0 — Baseline confiável**

- [ ] Inventário revisado.
- [ ] Critérios arquiteturais rastreados.
- [ ] SHA e estado real dos workflows registrados.
- [ ] Lacunas e bloqueios explicitados.
- [ ] Nenhum teste é descrito como aprovado sem execução observável.

**Saída:** baseline técnico aprovado para iniciar validações. Não significa que a plataforma esteja pronta para produção.

## 4. F1 — Execução Node.js ponta a ponta

**Objetivo:** provar o caminho completo de criação, autorização, lease, execução isolada e conclusão de um job Node.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F1-01 | Confirmar CI do worker e do servidor no SHA atual | G0 | Executar workflow completo; separar testes unitários, integração e E2E | URL da run, SHA, jobs e logs |
| F1-02 | Validar persistência e migrações PostgreSQL | F1-01 | Banco limpo, migrações, constraints, rollback/recuperação conforme desenho | Logs SQL/testes e estado final |
| F1-03 | Validar identidade de usuário e worker | F1-01 | Token válido, expirado, issuer/audience incorretos e subject não vinculado | Matriz de casos positivos/negativos |
| F1-04 | Validar autorização e isolamento entre tenants | F1-03 | Tentativas negativas com tenant/actor manipulados no payload | Testes automatizados e prova de rejeição |
| F1-05 | Validar origem imutável | F1-01 | SHA completo, ref não autorizada, ancestralidade e conteúdo divergente | Logs do source provider e SHA resolvido |
| F1-06 | Validar extração segura do source archive | F1-05 | ZIP traversal, symlink, entradas duplicadas, arquivo excessivo e expansão excessiva | Relatório de casos adversariais |
| F1-07 | Validar sandbox Docker controlado | F1-01 | Sem rede, rootfs read-only, usuário não-root, capabilities removidas e limites | Configuração efetiva e logs de execução |
| F1-08 | Validar resultado e auditoria | F1-02, F1-07 | Sucesso, falha, timeout e saída inválida | Registro de job, logs redigidos, status e checksum |
| F1-09 | Executar E2E integrado no CI | F1-02 a F1-08 | PostgreSQL real de CI, issuer local de teste, fixture source e container real | Run E2E completa e artefatos |

**Gate G1 — Node E2E**

- [ ] Todos os testes obrigatórios passam no mesmo SHA.
- [ ] Testes negativos demonstram rejeição correta.
- [ ] E2E executa sandbox real e PostgreSQL real.
- [ ] Evidências são recuperáveis e não contêm segredos.
- [ ] Limitações do ambiente de teste estão registradas.

**Limite importante:** E2E com issuer local e adaptador fake/fixture não prova a integração com OIDC de produção nem com uma instalação real de GitHub App. Isso pertence à F3.

## 5. F2 — Contratos, fila, scheduler e workers

**Objetivo:** garantir que tarefas tenham contratos estáveis, execução recuperável e comportamento previsível diante de falhas.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F2-01 | Documentar e versionar contrato de job | G1 | Validação de schema, compatibilidade e rejeição de campos desconhecidos/perigosos | Schema versionado e testes |
| F2-02 | Validar idempotência de enqueue/finish | F2-01 | Repetição de requisição, retry e duplicação concorrente | Testes de concorrência e registros |
| F2-03 | Validar lease e expiração | F2-01 | Worker desaparece, lease expira, outro worker assume | Linha do tempo de estados |
| F2-04 | Validar heartbeat e timeout | F2-03 | Heartbeat regular, atraso, perda de conexão e job travado | Logs e transições esperadas |
| F2-05 | Validar retry e dead-letter/estado terminal | F2-03 | Falhas transitórias e permanentes; limite de tentativas | Relatório de política de retry |
| F2-06 | Validar cancelamento e encerramento gracioso | F2-01 | Cancelamento antes, durante e depois da execução | Logs, estado final e ausência de job órfão |
| F2-07 | Validar scheduler sob concorrência | F2-02 a F2-05 | Múltiplos workers, capacidades diferentes e fila concorrente | Teste de carga controlado e fairness |
| F2-08 | Validar auditoria append-only e correlação | F2-02 a F2-07 | Eventos ordenados, correlation ID e tentativa de alteração | Testes de integridade e amostras de trilha |

**Gate G2 — Orquestração confiável**

- [ ] Contratos versionados e documentados.
- [ ] Idempotência, lease, heartbeat e timeout demonstrados.
- [ ] Retry limitado e estados terminais coerentes.
- [ ] Cancelamento sem deixar recursos órfãos.
- [ ] Auditoria correlacionada e protegida contra alteração indevida.

## 6. F3 — Aceitação com OIDC real e GitHub App real

**Objetivo:** provar que as integrações externas funcionam com credenciais e permissões reais, sem usar credenciais de produção.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F3-01 | Preparar ambiente de teste isolado e secrets manager | G1, G2 | Verificar segregação de ambiente e acesso mínimo | Diagrama, configuração redigida e checklist |
| F3-02 | Configurar OIDC real para workload de teste | F3-01 | Emissão, audience, issuer, expiração, rotação e rejeição de token inválido | Logs redigidos e matriz de testes |
| F3-03 | Instalar GitHub App em repositório de teste | F3-01 | Conferir permissões mínimas e escopo da instalação | Manifesto de permissões e readback |
| F3-04 | Testar leitura de origem e SHA | F3-02, F3-03 | Obter source de commit autorizado e rejeitar ref/commit não permitido | SHA, metadados e checksum |
| F3-05 | Testar dispatch e leitura de workflow | F3-03 | Disparar somente workflow permitido e ler resultado | Run ID, logs e permissões efetivas |
| F3-06 | Testar revogação e rotação | F3-02, F3-03 | Revogar grant, invalidar token e rotacionar credencial | Evidência de negação após revogação |
| F3-07 | Revisão de segurança e aceitação operacional | F3-04 a F3-06 | Revisão independente de permissões, logs e rollback | Ata de revisão e decisão assinada |

**Gate G3 — Integrações reais aceitas**

- [ ] OIDC real validado em ambiente de teste.
- [ ] GitHub App real validada em repositório de teste.
- [ ] Escopos mínimos e revogação demonstrados.
- [ ] Segredos fora do repositório, logs e container.
- [ ] Procedimento de rollback testado.

**Não inclui:** ativação de produção, deploy público, merge ou publicação.

## 7. F4 — Worker Android

**Objetivo:** transformar o fluxo validado em um APK reproduzível e verificável.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F4-01 | Definir template Android e toolchain fixada | G2, G3 | Reexecutar com mesmas versões e source SHA | Template, versões e hash de dependências |
| F4-02 | Validar Gradle Wrapper e build limpo | F4-01 | Build sem cache e dependências fixadas | Logs Gradle e SHA |
| F4-03 | Executar testes, lint e validação de manifesto | F4-02 | Unitários/instrumentados aplicáveis, lint e regras do manifesto | Relatórios XML/HTML |
| F4-04 | Verificar APK | F4-02 | apksigner, package ID, versão, certificado e checksum | Saída de verificação e SHA-256 |
| F4-05 | Instalar e testar em emulador | F4-03, F4-04 | Instalação, abertura, fluxo principal e regressão | Logs de instrumentação |
| F4-06 | Testar em dispositivo físico de entrada | F4-05 | Compatibilidade, memória, desempenho e falhas | Relatório do dispositivo e reprodução |
| F4-07 | Validar armazenamento e download de artefatos | F4-04 | Upload, checksum, URL expirada, permissão e retenção | Metadados e teste de acesso |
| F4-08 | Validar assinatura de release em ambiente controlado | F4-04 | Secret manager, assinatura e ausência de chave em logs/Git | Evidência redigida de assinatura |

**Gate G4 — Android aceito**

- [ ] Build limpo reproduzível.
- [ ] Testes e lint aprovados.
- [ ] APK verificado criptograficamente.
- [ ] Instalação e smoke test em emulador e dispositivo real.
- [ ] Compatibilidade e limitações documentadas.
- [ ] Chaves privadas protegidas e fora do Git.

## 8. F5 — Worker Godot

**Objetivo:** validar o caminho de importação, teste e exportação de projetos Godot.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F5-01 | Fixar versão Godot e export templates | G2, G3 | Conferir compatibilidade entre editor e templates | Versões e checksums |
| F5-02 | Importar projeto headless | F5-01 | Import sem erro e validação de recursos | Log de importação |
| F5-03 | Executar verificações e testes disponíveis | F5-02 | Testes automatizados, recursos ausentes e erros de script | Relatório e logs |
| F5-04 | Exportar Android | F5-03 | SDK, JDK, templates e configurações fixadas | Log de exportação |
| F5-05 | Verificar e instalar artefato | F5-04 | Assinatura, package, instalação e smoke test | APK, checksum e relatório |
| F5-06 | Auditar assets e plugins | F5-02 | Licenças, atribuições e restrições de redistribuição | Inventário SPDX/asset license |

**Gate G5 — Godot aceito**

- [ ] Importação headless limpa.
- [ ] Testes e verificações executados.
- [ ] Exportação Android reproduzível.
- [ ] APK verificado e testado.
- [ ] Assets e plugins licenciados.

## 9. F6 — Segurança de execução e isolamento

**Objetivo:** demonstrar proteção adequada antes de aceitar workloads públicos ou não confiáveis.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F6-01 | Atualizar threat model do Control Plane, Worker Gateway e sandbox | G1, G2 | Revisão de limites de confiança, ativos e abuso | Threat model versionado |
| F6-02 | Validar Permission Manager e Operation Gateway | G1, G2 | Testes de negação por padrão, menor privilégio e aprovação | Matriz de autorização |
| F6-03 | Validar isolamento multi-tenant ponta a ponta | F6-01, F6-02 | Testes negativos em API, banco, fila, storage e logs | Relatórios automatizados |
| F6-04 | Comparar Docker controlado com gVisor/Kata/microVM | F6-01 | PoC com workloads representativos, compatibilidade, escape-resistance conforme avaliação independente e custo | Benchmark, limitações e ADR |
| F6-05 | Selecionar isolamento reforçado, se necessário | F6-04 | Gate de adoção da tecnologia selecionada | ADR aprovado e plano de rollback |
| F6-06 | Validar quotas, rate limits e abuso | F6-01 | Concorrência, duração, CPU/RAM/PIDs/disco e flood | Testes de limites e métricas |
| F6-07 | Validar SBOM e atualização de dependências | F0-04 | Geração de SBOM, scanner, política de bloqueio e exceções | SBOM e relatório de scanner |
| F6-08 | Validar backup/restore e resposta a incidente | F6-01 | Exercício de restauração e simulação operacional | Relatório de recuperação e lições |

**Gate G6 — Segurança aprovada para o escopo declarado**

- [ ] Threat model revisado.
- [ ] Isolamento entre tenants testado.
- [ ] Workloads públicos não são habilitados com base apenas em Docker padrão.
- [ ] Isolamento reforçado escolhido por evidência e benchmark.
- [ ] Quotas, auditoria, SBOM e recuperação testados.
- [ ] Riscos residuais e escopo autorizado publicados.

## 10. F7 — Observabilidade, cache e otimização

**Objetivo:** otimizar somente gargalos medidos e provar que a otimização não reduz segurança ou isolamento.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F7-01 | Definir métricas mínimas do ciclo de job | G1, G2 | Medir espera, execução, falhas, retry e consumo | Catálogo de métricas |
| F7-02 | Instrumentar logs estruturados e correlation IDs | F7-01 | Rastrear job sem expor segredos | Exemplos redigidos e teste |
| F7-03 | Medir gargalos e custo por tipo de job | F7-01, F7-02 | Carga representativa e baseline | Relatório de benchmark |
| F7-04 | Avaliar OpenTelemetry/Prometheus | F7-03 | Comparar telemetria atual com stack proposta | PoC, overhead, custo e ADR |
| F7-05 | Avaliar cache de dependências/build | F7-03 | Comparar tempo, hit rate, integridade e isolamento | Benchmark antes/depois |
| F7-06 | Testar isolamento de cache por tenant e chave completa | F7-05 | Alterar commit, toolchain, dependência e parâmetros; provar invalidação | Testes de chave e negação cross-tenant |
| F7-07 | Definir retenção e orçamento operacional | F7-03 | Simular crescimento de logs, artefatos e egress | Projeção de custo e política |

**Gate G7 — Otimização justificada**

- [ ] Baseline medido.
- [ ] Tecnologia adicional demonstra benefício quantificado.
- [ ] Custo de operação e manutenção conhecido.
- [ ] Cache não cruza tenants e invalida corretamente.
- [ ] Telemetria não vaza segredos nem dados privados.

## 11. F8 — NEXORA AI Tutor por texto e voz

**Objetivo:** validar primeiro a utilidade pedagógica e a correção contextual sem depender de avatar 3D.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F8-01 | Organizar documentação versionada e glossário | G0 | Links, versões e revisão técnica | Base documental versionada |
| F8-02 | Criar tutor textual com contexto mínimo autorizado | F8-01 | Perguntas sobre telas e procedimentos; tentativa de contexto não autorizado | Casos de avaliação e logs redigidos |
| F8-03 | Avaliar correção e incerteza das respostas | F8-02 | Perguntas conhecidas, ambíguas e sem resposta na documentação | Scorecard de factualidade e abstenção |
| F8-04 | Implementar orientação passo a passo sem ação privilegiada automática | F8-02 | Confirmar que tutor explica, mas não executa ação sensível sem aprovação | Testes de fluxo e auditoria |
| F8-05 | Validar acessibilidade e compreensão | F8-02 | Participantes com diferentes níveis de familiaridade digital | Protocolo, resultados agregados e correções |
| F8-06 | Avaliar voz como adaptador opcional | F8-03, F8-05 | Legendas, interrupção, velocidade, modo sem voz e custo por sessão | PoC, métricas e ADR |
| F8-07 | Validar privacidade, retenção e experiência para menores | F8-02 | Revisão de minimização, consentimento e controles adequados | Avaliação documentada |

**Gate G8 — Tutor útil e acessível**

- [ ] Respostas vinculadas à documentação e versão da interface.
- [ ] Incerteza reconhecida em vez de instruções inventadas.
- [ ] Texto funciona sem voz, câmera ou avatar.
- [ ] Ações consequenciais continuam no Permission Manager/Approval Center.
- [ ] Acessibilidade, privacidade e custo avaliados.

## 12. F9 — Avatar 3D opcional

**Objetivo:** incorporar renderização 3D apenas se melhorar aprendizagem/experiência sem prejudicar aparelhos de entrada.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F9-01 | Definir critérios de sucesso e baseline 2D | G8 | Comparar conclusão de tarefas e compreensão com/sem avatar | Plano de avaliação |
| F9-02 | Inventariar modelos, animações, fontes e licenças | F9-01 | Verificar direitos de uso, modificação e redistribuição | Inventário de assets e licenças |
| F9-03 | Criar protótipo Three.js/VRM isolado | F9-02 | Carregamento, fallback e desligamento completo | Demo e medições |
| F9-04 | Medir FPS, memória, carregamento, bateria e tamanho | F9-03 | Níveis estático/2D, 3D reduzido e 3D completo em aparelhos de referência | Relatório por dispositivo |
| F9-05 | Testar acessibilidade e movimento reduzido | F9-03 | Teclado, leitor de tela, contraste, animação reduzida e alternativa 2D | Checklist e resultados |
| F9-06 | Comparar benefício pedagógico | F9-04, F9-05 | Estudo com tarefas equivalentes e grupo sem avatar | Resultados agregados |
| F9-07 | Decidir adoção, fallback ou adiamento | F9-06 | Revisão de custo, licenças e métricas | ADR com decisão explícita |

**Gate G9 — 3D aprovado como opcional**

- [ ] Direitos dos assets verificados.
- [ ] Desempenho atende limites definidos antes do teste.
- [ ] Experiência 2D continua completa.
- [ ] Benefício pedagógico demonstrado, não apenas preferência estética.
- [ ] Custo e manutenção aceitáveis.

## 13. F10 — Ecossistema de workers e provedores

**Objetivo:** ampliar a plataforma sem acoplamento a um fornecedor e sem enfraquecer governança.

| ID | Tarefa | Dependências | Testes/validação | Evidência obrigatória |
|---|---|---|---|---|
| F10-01 | Estabilizar contratos públicos de worker | G2, G3 | Compatibilidade de versões e testes de conformidade | Especificação e suíte de conformidade |
| F10-02 | Criar adaptador adicional somente diante de necessidade | F10-01 | Prova de conceito contra adaptador atual | ADR comparativo |
| F10-03 | Definir onboarding e revogação de worker comunitário | F6 | Identidade, escopo, isolamento, consentimento e revogação | Fluxo testado e política |
| F10-04 | Testar fairness, cotas e reputação sem privilégios especiais | F2, F6, F7 | Simulação multi-tenant e worker mal comportado | Relatório e regras |
| F10-05 | Publicar documentação e SDK mínimo, se necessário | F10-01 | Worker de referência externo passa suíte de conformidade | SDK, exemplo e CI |
| F10-06 | Revisar governança e compatibilidade | F10-02 a F10-05 | Revisão de segurança, licença e operação | ADR e relatório de release candidate |

**Gate G10 — Ecossistema pronto para expansão controlada**

- [ ] Contratos versionados e documentados.
- [ ] Worker externo não recebe privilégios implícitos.
- [ ] Revogação e isolamento testados.
- [ ] Adaptadores adicionais justificam custo e manutenção.
- [ ] Governança e suporte estão definidos.

---

## 14. Gate universal para incorporar qualquer tecnologia

Nenhuma dependência, serviço ou plataforma adicional será incorporada sem preencher todos os campos abaixo.

| Campo obrigatório | Pergunta que precisa ser respondida |
|---|---|
| Problema | Qual falha, gargalo ou limitação mensurável existe hoje? |
| Baseline | Como a solução atual se comporta? |
| Alternativas | É possível resolver com código existente, configuração ou ferramenta já adotada? |
| Benefício | Qual métrica deve melhorar e em quanto? |
| Teste | Qual PoC reproduz o cenário real e permite comparação? |
| Segurança | Aumenta superfície de ataque, privilégios ou fluxo de dados? |
| Licença | Qual licença exata da versão e das dependências transitivas? |
| Custo | Qual custo de infraestrutura, suporte, atualização e saída? |
| Reversibilidade | Como desativar, migrar ou substituir sem perda de dados? |
| Decisão | Quem revisou e qual ADR registra adotar, rejeitar ou adiar? |

**Decisões possíveis:** `ADOPT`, `KEEP_CURRENT`, `DEFER` ou `REJECT`.

Exemplos de tecnologias que permanecem condicionais até prova: Temporal, Dagger/BuildKit, OPA, SPIFFE/SPIRE, gVisor/Kata, Backstage, OpenTelemetry Collector, Prometheus, Three.js/VRM e provedores de voz/IA. A menção neste plano não equivale a aprovação para incorporação.

## 15. Matriz de rastreabilidade dos critérios arquiteturais

| Critério do documento-base | Tarefas principais | Evidência final |
|---|---|---|
| Identidade confiável | F1-03, F3-02 | Matriz de tokens e logs redigidos |
| Permission Manager / menor privilégio | F1-04, F6-02 | Testes de autorização |
| Isolamento multi-tenant | F1-04, F6-03 | Testes negativos em todas as camadas |
| Contratos tipados/versionados | F2-01, F10-01 | Schemas e suíte de compatibilidade |
| Source SHA imutável | F1-05, F3-04 | SHA e checksum do source |
| Fila, scheduler e resiliência | F2-02 a F2-08 | Testes de falha e concorrência |
| Sandbox e execução | F1-07, F6-04 a F6-06 | Configuração e relatório de isolamento |
| Android | F4-01 a F4-08 | APK, assinatura, testes e relatório físico |
| Godot | F5-01 a F5-06 | Logs, APK e inventário de assets |
| Artefatos e retenção | F4-07, F7-07 | Checksums e testes de acesso/expiração |
| Observabilidade | F7-01 a F7-04 | Métricas e benchmark |
| Cache seguro | F7-05, F7-06 | Benchmark e testes de isolamento |
| SBOM/licenças | F6-07, F5-06, F9-02 | SBOM e inventários |
| Custos sustentáveis | F7-03, F7-07, F8-06 | Projeções e limites publicados |
| Tutor acessível | F8-01 a F8-07 | Scorecards e avaliação de usuários |
| Avatar 3D opcional | F9-01 a F9-07 | ADR e benchmark por dispositivo |
| Workers/provedores substituíveis | F10-01 a F10-06 | Suíte de conformidade e ADRs |

## 16. Registro de ADRs e mudanças

Cada decisão de adoção deve criar um arquivo em `docs/architecture/decisions/` com:

- ID e título.
- Status: proposta, aceita, rejeitada, substituída.
- Contexto e problema mensurável.
- Alternativas consideradas.
- PoC, benchmark e resultados.
- Licenças, custos e riscos.
- Decisão e justificativa.
- Plano de migração/rollback.
- Revisores, data e commit SHA.

Não sobrescrever ADR histórico. Uma decisão substituída deve apontar para o ADR que a substituiu.

## 17. Painel de acompanhamento

Atualizar este painel somente após conferir as evidências correspondentes.

| Fase | Status inicial | Gate | Evidência/URL |
|---|---|---|---|
| F0 — Baseline | BACKLOG | G0 | Pendente |
| F1 — Node E2E | BACKLOG | G1 | Pendente |
| F2 — Fila e scheduler | BACKLOG | G2 | Pendente |
| F3 — OIDC/GitHub reais | BACKLOG | G3 | Pendente |
| F4 — Android | BACKLOG | G4 | Pendente |
| F5 — Godot | BACKLOG | G5 | Pendente |
| F6 — Segurança | BACKLOG | G6 | Pendente |
| F7 — Observabilidade/custos | BACKLOG | G7 | Pendente |
| F8 — Tutor texto/voz | BACKLOG | G8 | Pendente |
| F9 — Avatar 3D | BACKLOG | G9 | Pendente |
| F10 — Ecossistema | BACKLOG | G10 | Pendente |

### Registro de execução

| Data | Tarefa/Gate | Commit SHA | Run/teste | Resultado | Revisor |
|---|---|---|---|---|---|
| — | — | — | — | Nenhuma execução registrada neste plano | — |

## 18. Política de conclusão

Uma fase só pode ser marcada como `PASS` quando:

1. Todos os itens obrigatórios do gate foram executados.
2. As evidências apontam para o mesmo código/commit avaliado.
3. Falhas conhecidas foram corrigidas ou formalmente aceitas como risco residual dentro do escopo.
4. A revisão técnica foi registrada.
5. O resultado foi atualizado neste documento.

Este plano é um instrumento de rastreabilidade. Sua criação não significa que tarefas foram executadas, tecnologias incorporadas, testes aprovados ou infraestrutura provisionada.
