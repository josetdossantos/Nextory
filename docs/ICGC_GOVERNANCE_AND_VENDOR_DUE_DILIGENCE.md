# ICGC — Governança, segurança e avaliação de fornecedores para NEXORA

**Documento de integração técnica — proposta em branch, não incorporada à linha principal**  
**Data da pesquisa:** 12/12/2026  
**Projeto:** NEXORA, no repositório `josetdossantos/Nextory`  
**Referência transversal:** Infraestrutura Comum de Gestão e Confiança (ICGC)

## 1. Finalidade e limites

Este documento transforma as pesquisas recentes sobre governança, BPO, compliance e ferramentas externas em requisitos aplicáveis à NEXORA.

A ICGC fornece padrões reutilizáveis, não autoridade administrativa universal. A NEXORA conserva identidade, propriedade, administração, dados, credenciais, repositório, orçamento e decisões próprios. Nenhum prestador, plataforma, agente ou projeto irmão recebe poderes por associação.

Esta alteração foi preparada em branch documental separada. Não altera a branch `main`, não integra fornecedores, não cria contas, não concede acesso externo e não contrata serviços.

## 2. Resultado da pesquisa de fornecedores

### 2.1 +Compliance — candidata a serviço especializado, não a plataforma central

O site público da +Compliance descreve atuação em Governança Corporativa, Gestão de Riscos, Compliance e Integridade, investigações, due diligence, cybersecurity/forensics, ESG e BPO. A página de BPO menciona terceirização parcial ou integral de funções GRC, inclusive atuação como membro externo de comitê/conselho, Compliance Officer ou DPO.

O site também apresenta aplicações para canais de denúncia e ouvidoria, dashboards/BI de GRC, EAD, Portal de Governança de Dados, Portal de Compliance e RPA. O Portal de Compliance é descrito como ferramenta para concentrar documentos, evidências, indicadores e treinamentos. A página de BI descreve dashboards, KPIs, integração de fontes e suporte/terceirização operacional. São descrições comerciais do próprio fornecedor; não constituem validação técnica independente.

A empresa declara trabalhar com referências como ISO 9001, 14001, 27001, 31000, 37001, 37002, 37301, 45001 e PR 2030. Isso não deve ser interpretado como prova de que a empresa ou cada produto possua certificação nessas normas. Certificados, escopo, entidade certificadora e validade precisam ser verificados separadamente.

**Classificação para NEXORA:** possível prestador especializado para futura avaliação de governança, privacidade, auditoria ou treinamento. Não é, com as informações públicas encontradas, substituto comprovado de GitHub, do Permission Manager, do Operation Gateway ou da gestão de engenharia da NEXORA.

### 2.2 Limites de evidência e diligência obrigatória

A política pública de privacidade consultada descreve principalmente dados coletados pelo site institucional. Ela menciona uso de nuvem e a possibilidade de transferência ou processamento fora do Brasil. Isso não esclarece, por si só, como os produtos contratados, ambientes de clientes, canais de denúncia, portais ou serviços BPO tratariam os dados da NEXORA.

Antes de qualquer contratação ou integração, exigir respostas documentadas para:

1. Identidade jurídica da parte contratante, CNPJ, representantes e subcontratados.
2. Papel de controlador, operador ou controlador conjunto em cada fluxo de dados.
3. Localização de dados primários, backups, logs e suporte; países de transferência internacional.
4. Lista de subprocessadores e mecanismo de aprovação de alterações.
5. Criptografia em trânsito e repouso, gestão de chaves, MFA, SSO, RBAC e segregação entre clientes.
6. Logs de auditoria exportáveis, retenção, proteção contra alteração e acesso administrativo do fornecedor.
7. Política de incidentes, prazo de notificação, cooperação forense e evidências.
8. Backup, RPO/RTO, continuidade, recuperação e testes realizados.
9. Exportação integral em formato utilizável, prazo, custo e eliminação verificável ao encerrar o contrato.
10. APIs, webhooks, limites, documentação, versionamento e custo de integração.
11. SLA, suporte, disponibilidade, manutenção, atualização e gestão de vulnerabilidades.
12. Propriedade intelectual, confidencialidade, direito de auditoria, responsabilidade, seguro e plano de saída.
13. Escopo preciso de qualquer serviço DPO/BPO, independência, conflitos de interesse, substituição e limites de autoridade.
14. Evidência de certificações e auditorias alegadas, com escopo e validade.

Nenhum dado confidencial, código-fonte, segredo, credencial, dado pessoal ou informação de projeto deve ser enviado para demonstração comercial. Uma avaliação inicial deve usar dados fictícios e ambiente isolado.

### 2.3 Praxsi — avaliação suspensa por falta de evidência

O endereço `https://praxsi.com.br/` não pôde ser acessado pela ferramenta de pesquisa, e buscas pelo domínio não localizaram documentação pública confiável que permitisse identificar com segurança o produto, a empresa, as funcionalidades ou as condições comerciais.

**Classificação:** não avaliada. Não confundir com Praxus, Praxi, Praxio ou outras marcas de grafia semelhante. Não atribuir funcionalidades, preços, localização de dados ou garantias sem confirmação do domínio e documentação correta.

## 3. Decisão arquitetural

A NEXORA permanece como plataforma própria e independente. Ferramentas e prestadores externos podem ser avaliados como componentes substituíveis, nunca como autoridade de segurança.

Regras obrigatórias:

- Permission Manager é o ponto obrigatório de decisão de autorização.
- Operation Gateway é o ponto obrigatório de aplicação da política antes de operações privilegiadas.
- Nenhum fornecedor, agente de IA, plugin ou automação pode conceder a si próprio permissões.
- Acesso externo é mínimo, por recurso, finalidade, operação e prazo.
- Leitura deve preceder escrita; escrita deve ocorrer em branch e passar por revisão.
- Segredos ficam fora de prompts, logs, relatórios e repositórios.
- Aprovação de uma operação não autoriza outra operação, outro recurso ou outra finalidade.
- Projetos independentes não compartilham dados ou credenciais automaticamente.
- Integrações devem ser revogáveis e possuir trilha de auditoria.
- Toda dependência externa deve ter plano de exportação, substituição e encerramento.

## 4. Requisitos técnicos para o núcleo NEXORA

### Identidade e autorização
- Identificar ator, sessão, finalidade, recurso e escopo exato.
- Separar permissões de leitura, escrita, execução, publicação, instalação e acesso a dados pessoais.
- Aplicar expiração, revogação, limites de uso e versão da política.
- Validar novamente a autorização no momento da execução.
- Exigir confirmação informada para alterações consequenciais, publicação, implantação, compra, exclusão ou ação irreversível.

### Auditoria
- Registrar identificador da operação, ator/sessão, recurso, finalidade, risco, decisão, aprovação, adaptador, horário, resultado e verificação.
- Não registrar valores secretos nem conteúdo pessoal desnecessário.
- Proteger os registros contra alteração e permitir exportação.
- Registrar negações e falhas, não apenas sucessos.

### Execução
- Manter inspeção de repositórios em modo somente leitura por padrão.
- Executar builds e testes em sandbox com limites de CPU, memória, disco, tempo e rede.
- Fixar dependências e imagens de execução por versão/digest.
- Não executar scripts encontrados em repositórios durante uma inspeção.
- Exigir diff, revisão e estratégia de reversão antes de aplicar reparos.
- Guardar proveniência de artefatos, commit de origem e resultado dos testes.

## 5. Integração gradual com a ICGC

| Capacidade comum | Aplicação na NEXORA | Limite de independência |
|---|---|---|
| Catálogo de projetos | Identificar NEXORA e seus ambientes | Não concede acesso a outros projetos |
| Registro de decisões | ADRs, justificativas e histórico técnico | Decisões finais permanecem com a governança NEXORA |
| Gateway de operações | Permission Manager + Operation Gateway | Nenhum agente externo contorna o gateway |
| Auditoria | Eventos de autorização e execução | Logs não misturam dados de projetos |
| Gestão de riscos | Threat model, risco técnico e fornecedor | Risco é avaliado por projeto e por integração |
| Gestão de fornecedores | Due diligence, contrato e plano de saída | Fornecedor não assume propriedade nem controle |
| Gestão de artefatos | Hash, commit, testes, assinatura e proveniência | Artefatos permanecem exportáveis |

## 6. Estado técnico verificado na auditoria de 12/12/2026

O repositório `josetdossantos/Nextory` está acessível pela integração GitHub com permissões reportadas de administração, e a branch padrão consultada é `main`. A auditoria de conteúdo confirmou que o README identifica NEXORA como protótipo de engenharia com Permission Manager, Operation Gateway e AuditLog iniciais.

No commit consultado `84dd4a376ce7bebff656ad0442401d068fb7189e`, o workflow **NEXORA Core CI** terminou com falha. A verificação sintática passou, mas a suíte registrou 11 testes aprovados e 1 falha: `services/build-orchestrator/test/node-worker.test.js` importa `services/build-orchestrator/src/node-worker.js`, arquivo que não foi encontrado no commit. Isso bloqueia a declaração de CI verde e deve ser resolvido antes de considerar a etapa de build orchestration validada.

Este diagnóstico é evidência de CI do commit consultado; não é afirmação de que o produto inteiro esteja funcional ou seguro para produção.

## 7. Sequência de implementação recomendada

1. Corrigir a falha de CI do worker e obter uma nova execução verde.
2. Consolidar contratos de autorização e trilha de auditoria.
3. Adicionar identidade autenticada, persistência segura e aprovação confiável.
4. Completar o inventário somente leitura e o analisador de projetos.
5. Testar sandbox de build com rede restrita, dependências fixadas e limites.
6. Criar relatório de fornecedores e matriz de riscos antes de qualquer integração.
7. Fazer prova de conceito com dados fictícios e sem acesso a repositórios reais.
8. Somente após revisão contratual, jurídica, de segurança e autorização específica, decidir se algum serviço externo será contratado.

## 8. Decisão atual

- **Aprovado como direção arquitetural:** manter NEXORA independente, governada por permissões explícitas, auditoria e integrações substituíveis.
- **Candidata para diligência futura:** +Compliance, exclusivamente como prestador potencial de serviços especializados GRC/BPO ou fornecedor de aplicações a serem demonstradas.
- **Não avaliada:** Praxsi, por indisponibilidade do endereço e falta de evidência pública confiável.
- **Não aprovado:** contratação, criação de conta, compartilhamento de dados, integração de sistemas ou transferência de autoridade.

## 9. Fontes consultadas

- +Compliance — BPO: https://maiscompliance.com.br/bpo-business-process-outsourcing/
- +Compliance — Empresa: https://maiscompliance.com.br/empresa/
- +Compliance — Serviços: https://maiscompliance.com.br/servicos/
- +Compliance — Softwares e Aplicações: https://maiscompliance.com.br/softwares-e-aplicacoes/
- +Compliance — Portal de Compliance: https://maiscompliance.com.br/portal-de-compliance/
- +Compliance — Dashboards e BIs de GRC: https://maiscompliance.com.br/dashboards-e-bis-de-grc/
- +Compliance — RPA: https://maiscompliance.com.br/rpa-robotic-process-automation/
- +Compliance — Política de Privacidade: https://maiscompliance.com.br/politica-de-privacidade/

**Histórico:** documento novo, preparado em branch documental isolada. Não substitui Plano Diretor 1.0, Anexos Técnicos A 1.0 e B 1.0, nem modifica a branch principal.
