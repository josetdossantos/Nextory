# NINJA SHOBU — integração inicial no Android

Data: 2026-12-08

## Objetivo

Reintegrar ao aplicativo Android NEXORA o protótipo completo do NINJA SHOBU já existente na biblioteca do projeto, preservando a implementação anterior em vez de substituí-la por um jogo novo e simplificado.

## O que foi integrado

- O arquivo de jogo foi colocado em `app/src/main/assets/game/index.html`.
- A origem é o arquivo de projeto `Ninja Shobu - versão leve (1).html`, recuperado da biblioteca do projeto.
- O HTML é autocontido: não depende de bibliotecas, imagens ou fontes carregadas de servidores externos.
- O jogo usa Canvas 2D e possui quatro elementos canvas.
- O código contém sistemas de combate, inimigos, progressão de nível, missões, capítulos de história, equipamentos, pets, forja, configurações e salvamento local.
- A tela inicial Android da NEXORA já possui o link relativo `./game/index.html`, portanto o jogo abre dentro do WebView existente.
- O WebView Android já habilita JavaScript e DOM Storage, necessários para o funcionamento do jogo e seu armazenamento local.

## Verificações realizadas nesta etapa

- Fonte recuperada integralmente a partir do arquivo existente na biblioteca.
- Verificação sintática JavaScript com `node --check` sobre os blocos de script extraídos: aprovada.
- Verificação estática: quatro canvases, dois blocos script e nenhuma dependência remota externa.
- Integração registrada em uma branch de trabalho, sem alterar diretamente a branch `main`.

## Limites conhecidos

Esta integração restaura o protótipo 2D existente dentro do pacote Android. Ela **não transforma automaticamente** o jogo em 3D, não adiciona modelos 3D ou renderização 4K e não constitui ainda uma versão final de RPG comercial.

O objetivo seguinte é evoluir o jogo em etapas, preservando as mecânicas já existentes:
1. validar o carregamento e os controles no WebView Android;
2. instrumentar salvamento e carregamento com auditoria NEXORA, sem registrar conteúdo pessoal;
3. corrigir erros de execução encontrados em testes;
4. separar sistemas de jogo em módulos testáveis;
5. melhorar arte, animação, efeitos e desempenho;
6. avaliar uma migração gradual para um motor 3D (Unity ou Unreal) quando houver base técnica, recursos artísticos e orçamento de desempenho suficientes.

## Segurança e permissões

O jogo permanece contido nos assets locais do aplicativo. Nenhuma permissão adicional do Android é solicitada nesta integração. O acesso a recursos nativos continua sob o controle do NEXORA Permission Manager. O armazenamento local do jogo deve ser tratado como dados do próprio jogo, sem acesso a arquivos externos do usuário.

## Critério de conclusão

A integração só será considerada validada depois de uma compilação Android observada como concluída e de um teste real no aparelho, incluindo abertura do jogo, movimento, combate, troca de abas/telas e persistência do progresso após fechar e reabrir o aplicativo.
