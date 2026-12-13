# Plano de execução verificável do portfólio

**Data da inspeção:** 2026-12-13  
**Escopo:** leitura do repositório Nextory, branches acessíveis, repositório privado NINJA-SHOBU e execuções recentes do GitHub Actions.  
**Regra de segurança:** este plano não autoriza merge, exclusão, sobrescrita, publicação, contratação, acesso a contas externas ou alterações em dispositivos. Mudanças de código devem ocorrer em branches isoladas, com diff revisável e testes.

## Objetivo

Converter a visão colaborativa em entregas incrementais verificáveis. A NEXA deve distinguir claramente: ideia, especificação, código existente, teste automatizado aprovado, teste em dispositivo real e lançamento.

## Inventário observado

| Frente | Evidência observada | Estado honesto | Próxima entrega verificável |
|---|---|---|---|
| NEXORA | README, núcleo Kotlin/JavaScript, PermissionManager, OperationGateway, AuditLog e CI. A auditoria existente registra que o agente de IA e o construtor geral ainda não estavam implementados no código inspecionado. | Protótipo com núcleo parcial; não é produto concluído. | Unificar o caminho de autorização, fortalecer identidade/aprovação persistente e demonstrar um fluxo completo com testes de negação e auditoria. |
| NEXA Memory Bridge / Google Drive | Branch `feature/nexa-memory-bridge-google-drive`, commit inicial de especificação. | Especificação; OAuth, importador e sincronização ainda não comprovados como funcionais. | Importador local de exportação ChatGPT, índice pesquisável e depois conector Drive com escopo mínimo e consentimento explícito. A conexão Google não concede acesso automático ao histórico privado do ChatGPT. |
| PRATIQUE / VISORUM | Branch `work/pratique-visorum-foundation`, estrutura própria, arquitetura, roadmap, critérios de aceitação, protótipo web e testes. Execuções recentes do workflow VISORUM Prototype CI concluíram com sucesso. | Protótipo e documentação com CI aprovada; não equivale a piloto operacional nem validação pedagógica em campo. | Revisar critérios de aceitação, executar testes do protótipo e preparar piloto pequeno com métricas e validação humana. |
| Ninja Shobu | Repositório privado independente `NINJA-SHOBU`; Godot 4.5.1, cenas e sistemas de RPG/combat, cinco testes headless documentados; CI Godot e workflow Android recentes concluíram com sucesso. | Fundação jogável/protótipo; APK de CI não comprova instalação e desempenho no Moto G04s. Arte final e validação física continuam pendentes. | Reproduzir a build da branch de recuperação, confirmar artefato, instalar/testar em aparelho real somente com autorização explícita para qualquer reinício ou alteração. |
| Nexus Shobu | Branches de fundação e integração presentes no Nextory. | Há trabalho em branches; a situação integrada e o limite de produto precisam de auditoria antes de mudanças. | Fazer inventário de commits, diffs e dependências; preservar identidade e separação em relação ao Ninja Shobu. |
| NEXA TEMPEST / NEXA INTERCONECT | Carta fundadora e arquitetura do acervo existentes na biblioteca de conhecimento; branches e documentos NEXORA relacionados, mas nenhuma prova de produto independente completo nesta inspeção. | Direção estratégica e documentação; escopo de produto ainda precisa ser separado e priorizado. | Formalizar arquitetura de referência, MEPHA, governança, memória, autonomia responsável e matriz de interoperabilidade. |
| Conecta RP | Contexto estratégico disponível, mas não foi localizado código ou repositório próprio na inspeção limitada aos dois repositórios acima. | Não auditado tecnicamente; não declarar implementado. | Identificar repositório, arquivos, escopo do MVP, fluxos de entrega/pagamento e requisitos legais antes de construir. |

## Prioridade de execução proposta

1. **Estabelecer a base de continuidade:** Memory Bridge com importação auditável e armazenamento controlado pelo titular.
2. **Demonstrar uma capacidade real da NEXORA:** fluxo de análise somente leitura, com evidências, permissões e testes.
3. **Entregar uma fatia vertical do Ninja Shobu:** combate, inimigos, progressão, salvamento e validação em aparelho real.
4. **Transformar VISORUM em piloto mensurável:** trilha de aprendizagem, avaliação e evidência de aprendizagem.
5. **Auditar Nexus Shobu e Conecta RP:** só então definir entregas de implementação específicas.
6. **Consolidar NEXA TEMPEST / NEXA INTERCONECT:** arquitetura transversal, não um substituto confuso dos produtos integrantes.

## Critérios obrigatórios de conclusão

- Código e documentação em branch isolada.
- Diff revisável; nenhuma alteração destrutiva ou merge automático.
- Testes executados e resultado vinculado a commit específico.
- Limitações, riscos e dependências explicitados.
- Teste real separado de teste automatizado.
- Dados pessoais sob consentimento, minimização, criptografia e possibilidade de exportação/exclusão.
- Nenhuma alegação de autonomia, memória integral ou consciência sem evidência técnica correspondente.

## Limites desta auditoria

A inspeção foi remota e baseada em arquivos, branches e resultados do GitHub Actions. Não houve execução local de todos os projetos, teste físico do APK, validação com usuários, auditoria jurídica, nem inspeção de repositórios externos não identificados. Um workflow verde comprova apenas os passos automatizados daquele workflow e commit.

## Registro da primeira rodada

- Nextory: repositório público acessível; branch principal `main`; workflow NEXORA Core CI recente aprovado na branch `fix/build-orchestrator-node-worker`; houve também execução recente com falha em outra branch, que não deve ser ocultada.
- VISORUM: workflow recente aprovado na branch `work/pratique-visorum-foundation`.
- NINJA-SHOBU: repositório privado confirmado; workflows Godot CI e Android APK recentes aprovados em branches de recuperação.
- Nenhum merge ou alteração na branch principal foi realizado por esta auditoria.
