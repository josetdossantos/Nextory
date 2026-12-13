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

## Testes

Na raiz do repositório, `npm test` executa também os testes puros do protótipo; `npm run check` ainda não inclui os módulos do protótipo e deve ser ampliado em uma alteração posterior. Os testes não substituem revisão visual, acessibilidade com tecnologia assistiva ou teste em dispositivos reais.
