# NEXORA Project Integration Lab — arquitetura de integração e separação

Data: 2026-12-10
Estado: proposta arquitetural registrada; ainda não representa integração executável nem módulos concluídos.

## Objetivo solicitado

Trabalhar simultaneamente sobre o inventário de projetos para descobrir quais componentes se completam, criar contratos e protótipos de integração em um ambiente controlado e, depois, separar os produtos e desenvolvê-los individualmente, um de cada vez.

**Integração não significa fundir todos os produtos em um único APK, processo ou repositório.** Significa testar contratos, APIs, bibliotecas e fluxos compartilháveis sem misturar identidade, dados, ciclo de vida ou permissões.

## Inventário conhecido

| Produto / frente | Papel próprio | Relações possíveis |
|---|---|---|
| NEXORA | Assistente/plataforma de inteligência, diagnóstico, reparação, recuperação e criação/gestão de apps | Núcleo de agentes, permissões, memória isolada, ferramentas, testes e auditoria |
| Nexus Shobu | Plataforma/fábrica de desenvolvimento de jogos e ferramentas de criação | BuildKit, modelos 2D/3D, biblioteca de ativos, pipelines Godot, testes e distribuição |
| Ninja Shobu | Jogo independente de ação/RPG 3D | Consome ferramentas e bibliotecas da fábrica, mas mantém jogo, história, assets, saves e pacote próprios |
| Super APP 2.0 / 3.0 | Frentes de superaplicativo mencionadas no planejamento | Podem consumir identidade, assistente, navegação, permissões e serviços comuns após especificação |
| NEXORA Spatial | Presença digital/espacial do assistente, voz e evolução para avatar 3D/AR | Compartilha identidade do assistente, voz, memória autorizada, renderização e interface de dispositivos |
| Bibliotecas e ferramentas de criação | Componentes reutilizáveis: modelos Godot 2D/3D, personagens, cenários, fases, relatórios e pipelines | Fornecidas pelo Nexus Shobu por interfaces versionadas; ativos com licença e proveniência |

O inventário é baseado nos projetos e nomes já discutidos. Itens sem repositório/código identificável permanecem como frentes de produto a especificar; não serão tratados como aplicativos existentes.

## Camada comum candidata

### A. Núcleo de confiança e governança
- Identity Provider e sessão por usuário.
- Permission Manager obrigatório, com consentimento contextual e menor privilégio.
- Operation Gateway como única entrada para operações privilegiadas.
- Auditoria imutável, correlação de tarefas e proveniência.
- Cofre de segredos externo; nenhum token ou chave privada embutidos nos APKs.
- Políticas deny-by-default, aprovação humana para ações consequenciais e revogação.

### B. Núcleo de inteligência
- Orquestrador de agentes especializados, com papéis e ferramentas limitados.
- Memória compartilhada somente no nível de conhecimento comum permitido; memória de projeto segregada por namespace, ACL e retenção.
- Registro versionado de modelos/provedores, prompts, ferramentas e habilidades.
- Execução em workers isolados, limites de recursos, timeout, cancelamento e trilha de evidência.
- Pesquisa, planejamento, análise, geração, revisão e verificação como etapas separadas.

### C. Núcleo de engenharia
- Project Registry com identificadores e diretórios independentes.
- Build Orchestrator com adaptadores para Gradle/Android e Godot.
- Test Runner, Artifact Verifier, APK Manager e relatório de qualidade.
- Catálogo de templates e ativos com versão, licença, hash e compatibilidade.
- Integração GitHub por GitHub App de curta duração, escopo mínimo e workflow allowlist.

### D. Experiência e dispositivos
- Localização, acessibilidade, tema e preferências comuns.
- Camada de voz e avatar como serviço opt-in, sem tornar Spatial dependência obrigatória.
- Adaptadores Android/Web/Desktop e, futuramente, controles externos.
- APIs estáveis para que cada produto possa trocar interface ou provedor sem reescrever o núcleo.

## Matriz de compartilhamento e isolamento

| Componente | Compartilhar? | Regra |
|---|---|---|
| Identidade e sessão | Sim, via serviço | Escopos e sessões por produto |
| Permission Manager / Operation Gateway | Sim, como serviço central | Toda operação sensível passa por eles; políticas específicas por produto |
| Agentes e ferramentas | Sim, via catálogo | Cada agente recebe somente ferramentas e dados do projeto autorizado |
| Memória | Parcial | Memória global mínima; memória de cada projeto isolada e com ACL |
| Build/Test/Artifact pipeline | Sim, via adaptadores | Workspaces, artefatos, logs e chaves separados |
| Biblioteca de modelos e assets | Sim, via catálogo | Licença, versão, hash e compatibilidade obrigatórios |
| UI e navegação | Não fundir | Identidade visual e experiência próprias por produto |
| Código de domínio | Não fundir | Dependências por API/SDK; sem acoplamento direto entre produtos |
| Dados de usuário e saves | Não | Bancos/namespace, autorização, exportação e retenção separados |
| Credenciais e chaves de assinatura | Não | Segredos isolados por aplicação e ambiente |
| Releases, package IDs e versionamento | Não | Pipeline e ciclo de vida independentes |

## Laboratório de integração — método de trabalho

1. **Inventariar:** mapear repositórios, branches, diretórios, módulos, workflows, dependências, permissões e testes de cada frente.
2. **Classificar:** marcar cada componente como compartilhável, adaptável, duplicado, específico ou ainda inexistente.
3. **Contratar:** definir interfaces, eventos, schemas, versionamento, erros, autenticação, limites e critérios de compatibilidade.
4. **Prototipar em sandbox:** ligar componentes por adaptadores e dados sintéticos; nunca conectar produção ou dados pessoais por padrão.
5. **Testar complementaridade:** testes de contrato, integração, isolamento, falhas, carga, compatibilidade e recuperação.
6. **Registrar decisão:** compartilhar, manter adaptador, duplicar deliberadamente ou rejeitar integração; justificar com evidências.
7. **Separar:** congelar contratos aprovados e gerar um workspace/branch de produto por projeto, removendo dependências experimentais.
8. **Construir individualmente:** executar um produto por vez, com milestones, CI, APK/artefato e aceite próprios.
9. **Reintegrar somente melhorias comuns:** mudanças no núcleo passam por compatibilidade retroativa e testes de todos os consumidores.

## Sequência de construção após o laboratório

A análise e os protótipos de integração podem ocorrer em paralelo. A construção de produto e a validação final serão sequenciais:

1. **NEXORA Core:** segurança, identidade, memória isolada, agentes, Project Registry e auditoria.
2. **Nexus Shobu:** fábrica de jogos, biblioteca de ativos, templates, BuildKit e Test Lab.
3. **Ninja Shobu:** jogo independente consumindo contratos e ferramentas aprovados; primeiro uma fatia vertical completa.
4. **Super APP 2.0 / 3.0:** especificar e construir como produto separado, reutilizando somente serviços aprovados.
5. **NEXORA Spatial:** voz/avatar/AR em módulos opcionais, respeitando limites de hardware e consentimento.

Essa ordem poderá ser ajustada apenas por dependências comprovadas no inventário, não por conveniência ou suposição.

## Critérios para aprovar um componente compartilhado

- Interface documentada e versionada.
- Testes unitários e de contrato.
- Teste de isolamento entre projetos/usuários.
- Permission Manager e auditoria demonstrados.
- Comportamento definido em falha, indisponibilidade e revogação.
- Proveniência, licença e hash para ativos.
- Compatibilidade retroativa ou plano de migração.
- Nenhum segredo, save, arquivo privado ou identidade de um produto vazando para outro.

## Limites e estado real

- Este documento registra o método e a arquitetura de integração.
- Não declara que os produtos listados já possuem código, serviços ou repositórios operacionais.
- Não implanta PostgreSQL, hospedagem, agentes em background ou GitHub App.
- Não mescla PRs, não faz release e não substitui apps instalados.
- O laboratório deve começar com leitura de código e contratos em branches dedicadas; qualquer integração executável deve passar por CI e revisão antes de ser incorporada.
