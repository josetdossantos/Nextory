# VISORUM 0.1 — protótipo independente

**Estado:** protótipo web estático, demonstrativo e local. Não é serviço de produção.

## Abrir
Abra `prototype/index.html` em um navegador moderno. Não exige instalação de dependências, login, conta, servidor ou conexão de rede depois de obter os arquivos.

## Conteúdo demonstrativo
- Catálogo com uma trilha original de exemplo e três unidades.
- Navegação entre unidades e marcação de conclusão na sessão.
- Quiz com duas perguntas.
- Acompanhamento de progresso durante a sessão.
- Criação de rascunhos locais de curso.
- Exportação JSON dos dados fictícios.

## Validação automatizada
Na pasta `VISORUM`, execute:
```sh
npm test
npm run check
```

## Limitações conhecidas
- Progresso e rascunhos são mantidos apenas na memória da página; atualizar ou fechar reinicia a demonstração.
- Não há backend, autenticação, banco de dados, sincronização, IA, certificados, cursos oficiais ou recolha/envio de dados.
- O conteúdo é genérico e fictício; não representa treinamento aprovado pela PRATIKA nem substitui procedimentos profissionais.
- Ainda requer testes manuais em navegadores/dispositivos, revisão assistiva de acessibilidade e validação de instalação/uso no Android antes de ser considerado piloto.

## Privacidade
O protótipo não faz requisições de rede e não envia os dados digitados. A exportação JSON é acionada manualmente pelo usuário.
