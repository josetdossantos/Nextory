# VISORUM — protótipo local

## Executar

Abra `index.html` diretamente em um navegador moderno, inclusive como arquivo local. O protótipo não usa módulos ES, bibliotecas, fontes, imagens, APIs ou serviços externos; por isso não precisa de servidor nem publicação na internet.

## Fluxos demonstrados

- Catálogo com um curso genérico e fictício.
- Três unidades com navegação e conclusão em memória.
- Questionário com correção e feedback.
- Indicador de progresso da sessão.
- Estúdio para criar rascunhos locais.
- Exportação JSON iniciada pelo usuário.

## Privacidade e limites

Sem login, backend, banco, armazenamento persistente ou telemetria. Não coleta dados pessoais nem envia informações. Atualizar a página reinicia o estado. Conteúdo é demonstrativo e não representa procedimento, curso aprovado ou orientação técnica da PRATIKA.

## Testes e acessibilidade

Na raiz do repositório, `npm test` executa os testes puros do protótipo e `npm run check` verifica a sintaxe do aplicativo. O workflow dedicado também executa os testes no GitHub Actions. Os testes automatizados não substituem revisão visual, teste com teclado/leitor de tela ou validação em dispositivos reais.

A inspeção inicial e as pendências de acessibilidade estão em [Revisão de acessibilidade](../Testes/REVISAO_ACESSIBILIDADE_PROTOTIPO.md). O roteiro de validação manual e seus critérios estão em [Plano de validação](../Testes/PLANO_DE_VALIDACAO_PROTOTIPO.md). A trilha de exemplo e sua rubrica estão em [Qualidade na prática](../Projeto/TRILHA_DEMONSTRATIVA_QUALIDADE_NA_PRATICA.md).
