# Revisão de acessibilidade — VISORUM prototype

**Escopo:** inspeção estática do HTML/CSS/JS e recomendações; não equivale a auditoria WCAG completa nem a teste com pessoas usuárias.

## Itens observados

- Documento declara idioma `pt-BR`, viewport e título.
- Há landmarks principais (`header`, `main`, `nav`, `footer`) e rótulo para navegação.
- Campos do estúdio têm rótulos explícitos.
- Questionário usa `fieldset` e `legend`.
- Feedback de aula/avaliação usa região `role=status` e `aria-live`.
- Indicador de progresso expõe valores via `role=progressbar`.
- Estados de navegação usam `aria-current`.
- Há foco visível em controles e suporte a `prefers-reduced-motion`.

## Melhorias aplicadas nesta revisão

- Link para saltar diretamente ao conteúdo principal.
- Botões de navegação explicitamente definidos como `type=button`.
- Foco programático no título da área aberta e no título da unidade selecionada.
- Estado `aria-current` removido dos controles inativos em vez de expor o valor textual `false`.
- Rótulos e mensagens de estado mantidos em português.

## Pendências antes de declarar conformidade

1. Verificar contraste de todos os estados e textos com ferramenta WCAG.
2. Testar fluxo completo apenas com teclado, incluindo exportação e questionário.
3. Testar com pelo menos um leitor de tela em Android e desktop.
4. Verificar zoom/reflow a 200% e 400%, orientação e larguras estreitas.
5. Validar tamanho de alvos de toque em telas pequenas.
6. Testar com pessoas com diferentes necessidades de acesso e compreensão.
7. Adicionar legendas/transcrições se forem incluídos áudio ou vídeo.
8. Executar avaliação automatizada (ex.: axe ou Lighthouse) quando houver ambiente adequado; registrar ferramenta, versão e achados.

## Critério de saída

Não declarar “acessível” ou “conforme WCAG” apenas com base nesta inspeção. Registrar cada teste, ambiente, resultado, evidência e correção. A validação humana continua obrigatória.