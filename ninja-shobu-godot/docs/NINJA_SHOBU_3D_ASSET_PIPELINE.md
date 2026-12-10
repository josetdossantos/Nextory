# Ninja Shobu — pipeline de personagens 3D e animações

Status: especificação de produção; nenhum modelo final ou animação final é declarado como produzido.

## Direção visual obrigatória

- Action RPG 3D com estética anime de ação e acabamento semi-realista.
- Anatomia humana, proporções naturais, silhueta adulta e leitura clara durante o combate.
- Roupas ninja em camadas, tecidos, proteções, faixas, calçados e acessórios com materiais distintos.
- Materiais PBR com detalhes legíveis em tela de celular; iluminação e VFX não podem esconder a silhueta.
- Proibido visual blocado/cúbico tipo Roblox, aparência infantilizada ou simplificação excessiva.
- Personagem do jogador e rival devem compartilhar uma base de rig compatível, mas ter identidade, roupa, paleta e animações de personalidade próprias.

## Ordem de produção

1. **Shinobi jogável (personagem principal):** modelo humano completo, roupa base, katana, rig humanoide e conjunto mínimo de animações.
2. **Rival do dojo:** reutilizar o esqueleto compatível, com malha, roupa, materiais e postura próprios; preparar reações e ataques legíveis.
3. **Armas:** katana inicial como primeiro asset independente; pivô, mão de empunhadura e pontos de efeito configurados.
4. **Inimigo de campo e mini-chefe:** só depois de validar o fluxo de importação, rig, animações e custo de renderização dos dois primeiros personagens.
5. **Chefes e variações cosméticas:** expandir a biblioteca sem duplicar rigs e materiais desnecessariamente.

## Contrato técnico dos modelos

- Fonte editável preservada (por exemplo, Blender) e exportação de intercâmbio em glTF 2.0/GLB.
- Escala em metros; personagem com pés apoiados no plano do chão e origem no centro entre os pés.
- Orientação frontal consistente com o eixo -Z do Godot.
- Pose de referência A-pose ou T-pose consistente; mesma convenção entre personagem e inimigos retargetáveis.
- Esqueleto humanoide com nomes estáveis e hierarquia limpa; evitar ossos auxiliares desnecessários.
- Malha deformável com pesos de skinning revisados em ombros, cotovelos, quadris, joelhos, mãos e pescoço.
- Materiais PBR separados por função, UVs sem sobreposição involuntária e texturas compactadas para Android.
- Sem câmeras, luzes ou objetos de estúdio na exportação de runtime.
- Colisões e hitboxes pertencem à cena Godot, não à malha visual exportada.

## Conjunto mínimo de animações

| Grupo | Clips mínimos |
|---|---|
| Locomoção | idle, walk, run, start/stop, turn left/right |
| Ações básicas | jump, fall, land |
| Combate | attack_1, attack_2, attack_3, block, dodge, hit_react, stagger, death |
| Habilidade | katana_tornado_start, katana_tornado_loop, katana_tornado_end |
| Inimigo | enemy_idle, enemy_walk, enemy_attack, enemy_hit, enemy_stagger, enemy_death |

Regras:
- Para o primeiro controle mobile, preferir animações in-place; deslocamento e esquiva continuam controlados pela lógica de gameplay.
- Clips devem ter nomes estáveis, duração e loop definidos e transições sem saltos de pose.
- Ataques precisam de marcadores/eventos de animação para sincronizar janela de dano, VFX e áudio; o dano não deve depender apenas da aparência do golpe.
- A animação não pode ser o único mecanismo de colisão ou aplicação de dano.
- Preparar pontos de ancoragem para mão/arma, bainha, VFX e câmera sem acoplar scripts ao nome de nós gerados automaticamente.

## Integração Godot 4.5.1

- Importar GLB por glTF 2.0 e manter fonte editável fora dos arquivos gerados pelo importador.
- Criar cenas separadas: `characters/player/shinobi_player.tscn`, `characters/enemies/dojo_rival.tscn` e `weapons/katana/katana_basic.tscn`.
- Manter gameplay, colisões, atributos e equipamento fora da malha importada.
- Usar AnimationPlayer/AnimationTree para estados e blend de locomoção; scripts chamam estados por uma API estável.
- Validar retargeting antes de produzir o elenco completo.
- Não editar manualmente arquivos importados em `.godot/imported`; corrigir a fonte e reimportar.

## Orçamento inicial de desempenho

Os valores abaixo são limites de produção iniciais a medir, não medições já obtidas no Moto G04s.

| Perfil | Meta de conteúdo |
|---|---|
| Baixo | 1 personagem principal + 1 inimigo visível; sombras desativadas ou reduzidas; texturas menores; VFX simplificados; escala 3D reduzida |
| Médio | 1–3 personagens visíveis; sombras seletivas; texturas otimizadas; VFX moderados |
| Alto | Mais detalhe de materiais e efeitos, sombras seletivas e maior escala 3D, sempre condicionados à medição real |

- Alvo inicial: gameplay estável a 30 FPS no aparelho de referência; medir frame time, memória, aquecimento e tempo de carregamento antes de elevar o alvo.
- Começar com texturas 1K para personagens e permitir 2K apenas onde a medição justificar.
- Preferir atlas/material compartilhado, limitar transparências e overdraw, reduzir ossos e influências por vértice quando a qualidade permitir.
- Preparar LODs para personagens e cenário; distância e quantidade de efeitos devem responder ao preset.
- Não exigir Full HD/4K nem presumir suporte a recursos gráficos de desktop.
- O perfil automático nunca deve reduzir a resolução abaixo de um limite visual jogável; manter opção manual.

## Critérios de aceite de cada asset

1. Silhueta e anatomia aprovadas em vista frontal, lateral e traseira.
2. Deformação sem clipping grave em ombros, cotovelos, quadris e joelhos.
3. Katana permanece presa à mão durante combos, bloqueio e esquiva.
4. Todos os clips reproduzem sem erro de importação e sem pose quebrada.
5. Materiais e texturas funcionam no renderer Compatibility do Godot.
6. Teste em Android: draw calls, FPS, memória, temperatura e legibilidade da silhueta.
7. Nenhum asset final substitui placeholders antes de existir rollback e teste da cena.

## Próxima entrega de arte

O primeiro pacote de arte deve conter somente:
- Shinobi principal: modelo, rig, materiais e animações essenciais.
- Rival do dojo: modelo, rig compatível e animações de combate essenciais.
- Katana inicial: modelo, materiais, pivô e sockets de efeitos.
- Uma cena de showcase para revisar iluminação, escala, materiais e deformações.

Concept art 2D pode orientar o design, mas não é modelo 3D, rig ou animação. Imagens geradas não devem ser importadas como se fossem personagens jogáveis. A produção precisa entregar malha, esqueleto, pesos, clips e arquivos-fonte utilizáveis no Godot.
