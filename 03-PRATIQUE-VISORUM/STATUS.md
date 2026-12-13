# Status — PRATIQUE / VISORUM

**Atualizado:** 2026-12-13  
**Branch:** `work/pratique-visorum-foundation`  
**Pull request:** #36 (draft; não mesclado)

## Estado verificado

| Entrega | Estado |
|---|---|
| Proposta preliminar PRATIQUE | Existe como PDF de 5 páginas na Library |
| Projeto PRATIQUE consolidado | Documento 0.2 criado nesta branch |
| Visão de produto VISORUM | Criada nesta branch |
| Arquitetura lógica | Criada nesta branch |
| Roadmap do MVP | Criado nesta branch |
| Critérios de aceitação | Criados; testes ainda não executados |
| Benchmark Articulate 360 | Matriz inicial criada; Articulate permanece apenas referência |
| Protótipo navegável VISORUM | Criado; abre diretamente como arquivo local; CI específico aprovado |
| Programa de curso específico | Não definido: falta selecionar público, tema e conteúdo-fonte validado |
| Piloto PRATIKA | Não autorizado nem iniciado |
| Backend, autenticação e banco | Não implementados |
| Validação pedagógica e de acessibilidade com usuários | Pendente |

## Segurança da mudança

- Alterações limitadas à branch de trabalho.
- `main` preservada.
- PR em rascunho para revisão; não fazer merge automaticamente.
- Nenhum gasto, contratação, credencial ou dado real de participante.
- Nenhum uso autorizado de marca ou material interno da PRATIKA.

## Bloqueios para avançar ao piloto

1. Definir a necessidade e atividade prioritária com a organização.
2. Identificar responsável técnico e responsável pedagógico.
3. Obter conteúdo-fonte e autorização de uso.
4. Confirmar público, condições de participação e indicadores.
5. Aprovar custos reais, se houver, antes de qualquer execução.

## Próxima etapa técnica

Construir protótipo navegável offline com dados fictícios: catálogo, curso, unidade, questionário, progresso e estúdio de rascunho. Depois executar testes funcionais e revisar acessibilidade antes de chamar o protótipo de demonstrável.


## Validação do protótipo

O workflow independente `VISORUM Prototype CI` passou em checkout, verificação de sintaxe e quatro testes unitários: https://github.com/josetdossantos/Nextory/actions/runs/49053705454. O workflow global ainda depende da correção do Node worker, tratada na PR #37.
