# Ninja Shobu — pipeline do personagem principal

## Objetivo

Substituir o manequim procedural atual por um personagem original de ação/anime RPG, com anatomia e proporções humanas, rig humanoide e animações reutilizáveis no menu e no combate. Não usar silhueta blocada, proporções infantis ou acabamento low-poly como arte final.

## Estado verificado na branch 0.2

- `game_bootstrap.gd` cria o jogador e o rival com cápsulas, esferas e caixas.
- O rig atual é apenas uma hierarquia de `Node3D`; não há `Skeleton3D`, `AnimationPlayer` ou `AnimationTree`.
- A animação atual do jogador limita-se ao giro do pivô do braço direito durante o ataque.
- O controlador móvel já emite eventos separados para movimento, câmera, ataque, esquiva, salto e bloqueio. A substituição visual deve preservar esses sinais e a API de movimento.

## Contrato do asset

Entregar o personagem como GLB/glTF original, com:
- malha humanoide otimizada, silhueta legível e materiais PBR econômicos;
- armature humanoide com nomes de ossos estáveis e orientação consistente;
- origem no chão, eixo frontal documentado e escala de referência de aproximadamente 1,8 m;
- animações nomeadas e separadas, sem dependência de scripts externos;
- textura em resoluções móveis e materiais compartilháveis;
- licença e procedência dos arquivos registradas no repositório.

Mixamo pode ser usado para prototipar/retarget de movimentos compatíveis; o modelo final, roupas, armas e identidade visual devem ser originais ou licenciados para redistribuição no jogo.

## Biblioteca mínima de animações

| Estado | Uso e critério |
|---|---|
| `idle` | Ciclo em loop, respiração discreta, postura pronta |
| `walk` / `run` | Ciclos em loop, transição suave por velocidade |
| `turn_left` / `turn_right` | Ajuste de orientação sem deslizar os pés |
| `attack_1` / `attack_2` / `attack_3` | Combo com antecipação, impacto e recuperação |
| `block` | Guarda sustentada, com saída suave |
| `dodge` | Evasão curta; janela de invulnerabilidade controlada pela lógica de combate, não pela animação |
| `jump_start` / `fall` / `land` | Salto responsivo e aterrissagem |
| `hit_react` | Reação curta sem interromper indevidamente estados prioritários |
| `victory` | Pose/ciclo para menu e fim de combate |

## Arquitetura Godot

1. Cena independente `PlayerCharacter.tscn`: `CharacterBody3D`, colisão, nó visual, `Skeleton3D`, `AnimationPlayer` e `AnimationTree`.
2. `AnimationTree` com máquina de estados para locomação e estados de ação; blend de idle/walk/run controlado por velocidade.
3. O controlador de personagem recebe intenções (movimento, ataque, defesa, esquiva, salto) e publica estado; não deve conter lógica de UI.
4. Combate permanece separado: dano, combo, postura, i-frames e cooldowns são decididos pela lógica, com sinais/eventos de animação apenas para sincronizar impacto e efeitos.
5. Menu reutiliza a mesma cena em modo de demonstração, com câmera própria e animações idle/victory, sem instanciar lógica de combate.
6. Inimigos devem compartilhar o contrato de rig/animações, mas usar controladores de IA distintos.

## Desempenho e compatibilidade

- Manter renderer Compatibility e validar no Moto G04s / Android 14.
- Limitar influências por vértice, tamanho de texturas, materiais e luzes com sombra.
- Evitar física de tecido/cabelo em tempo real; preferir ossos simples ou animação baked.
- Medir FPS, memória e tempo de carregamento com o personagem e cenário juntos.
- Preservar a versão 0.1.0 funcional e desenvolver a substituição apenas na branch 0.2 até passar testes.

## Critérios de aceite

- Importação headless sem erros e export Android reproduzível.
- Todas as animações obrigatórias existem, têm nomes estáveis e não causam pose quebrada na transição.
- Locomoção, ataque, bloqueio, esquiva e salto funcionam com teclado e controles táteis.
- A esquiva não concede invulnerabilidade fora da janela definida pela lógica.
- Menu e combate usam o mesmo asset sem duplicar recursos pesados.
- Teste de instalação e execução no Moto G04s antes de promover a versão.
- Nenhum conteúdo pago, anúncio ou compra com dinheiro real.

## Próxima entrega de implementação

Importar o primeiro GLB humanoide original/licenciado, validar escala/eixos/armature, montar `PlayerCharacter.tscn`, ligar a máquina de estados e substituir o manequim somente depois de confirmar que os controles atuais continuam funcionando.
