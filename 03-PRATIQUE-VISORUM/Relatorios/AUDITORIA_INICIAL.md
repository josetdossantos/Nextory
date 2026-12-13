# Auditoria inicial — PRATIQUE / VISORUM

**Data:** 2026-12-13  
**Escopo:** proposta original PRATIQUE, documentação adicionada na branch de fundação e qualidade do repositório Nextory necessária para validar esta entrega.  
**Natureza:** auditoria documental e de CI; não é auditoria jurídica, de segurança de produção ou avaliação com usuários.

## 1. Resumo executivo

A proposta original de cinco páginas tem uma base responsável: apresenta PRATIQUE como proposta independente, condiciona piloto à autorização da PRATIKA, prevê análise de custo-benefício e reconhece limites de uso de marca, dados e materiais. O principal problema não é uma afirmação incorreta evidente, mas a distância entre a proposta conceitual e um programa educacional operacional ou uma plataforma demonstrável.

A documentação 0.2 desta branch melhora a separação de responsabilidades: PRATIQUE é o programa/proposta de capacitação; VISORUM é a plataforma independente que poderá apoiar a aprendizagem. Ainda não existe implementação funcional VISORUM, conteúdo de curso validado, piloto autorizado ou evidência de impacto.

## 2. Achados, riscos e soluções

| ID | Achado | Risco / impacto | Solução recomendada | Prioridade |
|---|---|---|---|---|
| A01 | Público, função e necessidade de aprendizagem ainda não foram definidos | Curso genérico e sem aderência operacional | Descoberta com patrocinador e responsáveis; definir uma atividade, público, pré-requisitos e resultados observáveis | Crítica para piloto |
| A02 | Não há matriz de competências nem objetivos instrucionais por curso | Não é possível avaliar se houve aprendizagem útil | Criar mapa competência → objetivo → conteúdo → prática → avaliação → evidência | Alta |
| A03 | Não existe programa de curso concreto | Proposta ainda não pode ser aplicada como treinamento | Produzir uma trilha curta demonstrativa com conteúdo fictício até obter fonte autorizada; depois revisão por especialista | Alta |
| A04 | VISORUM ainda é arquitetura e documentação, não software | Risco de confundir visão com produto pronto | Construir protótipo navegável sem backend e com dados fictícios; marcar claramente como demonstração | Alta |
| A05 | Critérios de teste existem, mas ainda não foram executados contra software | Não há evidência de funcionamento, segurança ou acessibilidade | Implementar protótipo e automatizar fluxos; executar testes manuais de teclado/leitor de tela e revisão pedagógica | Alta |
| A06 | Indicadores estão listados, mas não têm fórmula, linha de base ou método | Resultados podem ser interpretados de forma incorreta | Definir dicionário de métricas, fonte, periodicidade, responsável e limitações antes do piloto | Média |
| A07 | Proposta menciona PRATIKA como destinatária e exemplos de expansão comercial | Pode parecer parceria, endosso ou diagnóstico institucional | Preservar aviso de independência; obter autorização escrita antes de usar marca, dados, processos ou narrativas institucionais | Crítica para divulgação externa |
| A08 | Proteção de dados descrita em termos gerais | Risco de coletar dados de trabalhadores sem finalidade e governança suficientes | Antes de piloto, elaborar inventário de dados, finalidade/base legal, retenção, acesso, transparência e avaliação responsável LGPD | Crítica para piloto |
| A09 | Proposta não define titularidade, licenças e cessão de conteúdos produzidos por instrutores | Conflito de direitos e dificuldade de reutilização | Adotar política de autoria/licenciamento e autorização de uso antes de produção ou publicação | Alta |
| A10 | Não há modelo operacional de suporte, atualização e retirada de conteúdo | Conteúdo desatualizado pode continuar sendo utilizado | Designar proprietário, revisor técnico, validade, versão e fluxo de suspensão | Média |
| A11 | Custos reais do piloto não estão estimados | Orçamento zero de desenvolvimento pode ser confundido com custo zero de operação | Manter orçamento atual zero; antes de piloto, estimar horas, equipamentos, conectividade, instrutores, suporte e manutenção | Alta para decisão financeira |
| A12 | Não há evidência de validação com usuários ou teste em dispositivos | Usabilidade e acessibilidade permanecem hipóteses | Fazer sessões controladas com participantes autorizados e registrar achados sem expor dados pessoais | Alta |

## 3. Revisão da proposta original

### Pontos fortes
- Não promete receita, contratos ou economias garantidas.
- Recomenda piloto pequeno e previamente aprovado.
- Considera custos diretos, indiretos e horas de trabalho.
- Inclui bem-estar, acessibilidade e diferentes níveis de experiência.
- Declara independência e restringe uso de marca, imagem, materiais e dados da PRATIKA.
- Separa projeções de resultados realizados.

### Melhorias necessárias antes do envio
- Preencher nome, cargo e contato do proponente.
- Identificar destinatário e data, se a apresentação for formal.
- Incluir um resumo executivo visual de uma página.
- Anexar um exemplo concreto de trilha e uma amostra de atividade, claramente identificadas como demonstrativas.
- Explicar a diferença entre PRATIQUE (programa/proposta) e VISORUM (plataforma), se ambos forem apresentados juntos.
- Não usar logotipo, imagens ou dados internos da PRATIKA sem autorização.
- Substituir benefícios genéricos por hipóteses mensuráveis, sem apresentar resultados ainda não observados.

## 4. Auditoria técnica da documentação 0.2

- Separação PRATIQUE/VISORUM: definida.
- Arquitetura modular e MVP: definidos em nível conceitual.
- Privacidade, acessibilidade e papéis: requisitos documentados.
- Critérios de aceite: definidos, mas sem execução.
- Benchmark Articulate 360: matriz inicial qualitativa; não é teste comparativo prático nem avaliação atual de preços/licenças.
- Protótipo navegável: ausente.
- Backend, banco e autenticação: ausentes.
- Integrações e exportação interoperável: apenas previstas.
- Programa educacional específico: ausente até escolha de público/atividade e validação de fonte.

## 5. Qualidade do repositório e CI

A branch de fundação PR #36 executou CI contra a base `main`. O job de sintaxe passou, mas a suíte falhou porque o teste existente `services/build-orchestrator/test/node-worker.test.js` importa `services/build-orchestrator/src/node-worker.js`, ausente na `main`.

Foi aberta uma PR independente #37 para restaurar o módulo ausente. Na execução mais recente observada, o CI da PR #37 passou com checkout, verificação de sintaxe e testes automatizados. A PR #37 permanece draft e não foi mesclada. A PR #36 também permanece draft; não se deve tratar sua CI como verde até que a correção de base seja integrada e a suíte seja reexecutada.

## 6. Plano de correção em ordem

1. Manter as duas PRs separadas e não mesclar sem revisão.
2. Concluir revisão técnica da PR #37, especialmente integração real com scheduler/source provider, limpeza de workspace, cancelamento em perda de lease e isolamento de tenant.
3. Após aprovação humana da PR #37, integrar a correção e reexecutar CI da PR #36.
4. Criar protótipo VISORUM offline, responsivo, com dados fictícios: catálogo, curso, unidade, questionário, feedback, progresso e estúdio em rascunho.
5. Criar trilha demonstrativa genérica, com objetivos, conteúdo original, atividade prática, avaliação e rubrica; não representar como curso aprovado pela PRATIKA.
6. Executar testes funcionais, acessibilidade e compatibilidade móvel; registrar evidências e falhas.
7. Preparar apresentação institucional editável, resumo executivo e demonstração.
8. Só então solicitar à PRATIKA autorização e contexto para escolher o piloto real.

## 7. Limites desta auditoria

Não houve entrevista com a PRATIKA, funcionários ou especialistas; não foram fornecidos procedimentos internos autorizados; não foram coletados dados reais; não foi feita análise jurídica formal; não houve teste de software VISORUM porque a plataforma ainda não existe. As recomendações são um plano de trabalho e não atestam conformidade ou eficácia.

## 8. Estado de conclusão

**Auditoria documental inicial concluída.**  
**Projeto PRATIQUE/VISORUM ainda não concluído.**  
A próxima entrega técnica é o protótipo navegável e a trilha demonstrativa, não um piloto empresarial.
