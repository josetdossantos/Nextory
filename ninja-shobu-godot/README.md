# Ninja Shobu — Godot 4

Projeto independente para evoluir o Ninja Shobu de protótipo 2D para RPG de ação 3D.

## Estado desta fundação

- Projeto Godot 4 separado do módulo Android legado.
- Renderizador Compatibility para priorizar compatibilidade móvel.
- Arena 3D inicial, iluminação, câmera de terceira pessoa e controlador de personagem.
- Modelo humanoide provisório construído com cápsulas e esfera; não representa o modelo artístico final.
- Movimento WASD, salto e rotação de câmera pelo botão direito do mouse.

## Abrir

1. Instale Godot 4.5.1 Standard.
2. Importe o arquivo project.godot.
3. Execute o projeto com F6/F5.

## Próximas etapas

1. Substituir o manequim provisório por personagem humanoide original, rigged e animado.
2. Criar combate corpo a corpo, esquiva, bloqueio, inimigos e câmera móvel.
3. Adicionar controles táteis, HUD adaptável e testes em Android.
4. Criar pipeline de exportação Android com templates Godot e SDK/NDK versionados.
5. Avaliar PCK para conteúdo adicional assinado e validado; nunca tratar PCK como APK.

## Segurança

O jogo não deve executar código baixado arbitrariamente. Conteúdo adicional deve ser composto por recursos e dados declarativos, com manifesto, hash e assinatura verificados antes do carregamento.

## Configurações gráficas (primeira implementação)

O projeto agora possui um autoload único `GameSettings`, compartilhado pela cena principal e pelo menu gráfico:

- Perfis Baixo, Médio, Alto e Ultra aplicam escala real do buffer 3D (bilinear), distância de câmera, sombras direcionais, neblina e visibilidade de detalhes do cenário.
- O modo Automático recomenda um perfil usando plataforma, quantidade de núcleos de CPU e resolução reportada da tela. Essa heurística é conservadora e não equivale a uma leitura direta de RAM/GPU; deverá ser calibrada com medições em aparelhos reais.
- O modo Manual preserva o perfil, escala e opções escolhidas, sem sobrescrita automática.
- As configurações são gravadas em `user://ninja_shobu_settings.cfg` e restauradas ao iniciar.
- O teste `tests/test_game_settings.gd` verifica persistência, recomendação, escala do Viewport e efeitos nos nós gráficos; ele é executado no workflow Godot Android.

A resolução 3D é escalada sem alterar a resolução física do painel. O sistema não promete suportar todas as combinações de resolução ou GPU: o próximo ciclo deve medir FPS, estabilidade e temperatura em dispositivos físicos, começando pelo Moto G04s Android 14. Os perfis automáticos são recomendações iniciais, não uma certificação de compatibilidade.
