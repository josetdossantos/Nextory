# Status — PRATIQUE / VISORUM

**Atualizado:** 2026-12-13  
**Branch:** `work/pratique-visorum-foundation`  
**Pull request:** #36 (draft; aberto; não mesclado)  
**Dependência:** PR #37 (draft; aberta; não mesclada), atualmente usada como base temporária.

## Estado verificado

| Entrega | Estado |
|---|---|
| Proposta preliminar PRATIQUE | Existe como PDF de 5 páginas na Library |
| Projeto PRATIQUE consolidado | Documento criado nesta branch |
| Visão de produto VISORUM | Criada nesta branch |
| Arquitetura lógica e roadmap do MVP | Criados nesta branch |
| Critérios de aceitação e benchmark Articulate 360 | Matriz inicial criada; sem contratação ou dependência |
| Auditoria inicial | 12 achados documentados |
| Protótipo navegável offline | Catálogo, três unidades, quiz, progresso, rascunho e exportação JSON |
| Trilha pedagógica demonstrativa | Objetivos, conteúdo, exercício, avaliação, rubrica e indicadores documentados |
| Revisão inicial de acessibilidade | Melhorias no código e checklist de pendências documentados; sem declaração de conformidade |
| Testes unitários do protótipo | 4/4 aprovados no workflow dedicado no HEAD atual (run #7) |
| Curso específico validado para uma organização | Não definido; conteúdo atual é fictício e genérico |
| Piloto PRATIKA | Não autorizado nem iniciado |
| Backend, autenticação e banco | Não implementados |
| Validação com participantes e tecnologia assistiva | Pendente |

## Segurança e escopo

- Alterações limitadas à branch de trabalho e PR #36.
- `main` preservada; PRs não mescladas.
- Nenhum gasto, contratação, credencial ou dado real de participante.
- Nenhum uso autorizado de marca ou material interno da PRATIKA.
- Protótipo funciona localmente, sem backend, telemetria ou envio de dados.

## Bloqueios para um piloto real

1. Definir necessidade, público e atividade prioritária com a organização.
2. Identificar responsáveis técnico e pedagógico.
3. Obter conteúdo-fonte e autorização de uso por escrito.
4. Validar tecnicamente as instruções e pedagogicamente os objetivos/avaliação.
5. Aprovar custos reais, privacidade, retenção e condições de participação.
6. Fazer teste assistivo e com participantes antes de qualquer uso operacional.

## Próxima etapa técnica

Revisar o fluxo de autoria, melhorar a experiência em celular e executar testes manuais de teclado/leitor de tela. A validação global do repositório depende da revisão e eventual integração da PR #37; depois, a PR #36 deve voltar a ter `main` como base e executar todos os checks. Nenhuma mesclagem será automática.
