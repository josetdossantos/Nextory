# Ninja Shobu — visão de jogabilidade 3D 0.2.0

## Objetivo desta etapa

Evoluir a prévia de cenário 3D 0.1.0 para um jogo de ação e aventura com personagens selecionáveis (ninja masculino e feminino), inimigos variados, chefes de fase e interação real com o ambiente. Esta especificação orienta os próximos protótipos e a produção de assets em Tripo/Meshy.

## Regras de preservação

- O protótipo 2D em `app/src/main/assets/game/index.html` permanece intacto e acessível.
- A cena experimental 3D em `app/src/main/assets/game3d/index.html` permanece preservada como marco visual 0.1.0.
- O trabalho novo deve permanecer em branch de desenvolvimento, sem merge em `main`, release ou publicação de APK sem aprovação específica.
- Nenhum asset gerado será tratado como pronto para produção antes de revisão de licença, geometria, rig, materiais, tamanho e desempenho no aparelho-alvo.

## Direção de jogo

Aventura de ação ninja em fantasia japonesa. Arte estilizada low-poly, silhuetas legíveis, cores e materiais consistentes, cenários modulares e leitura clara dos perigos. A prioridade é jogabilidade responsiva e desempenho em Android; fidelidade visual cresce gradualmente sem comprometer estabilidade.

## Personagens selecionáveis

### Ninja masculino — variante de personagem A
- Seleção no início da campanha ou no menu de personagem.
- Combate corpo a corpo equilibrado, esquiva, salto e arremesso de kunai.
- Equipamentos e cosméticos desbloqueáveis.
- Modelo, rig e animações próprios; não apenas troca de textura.

### Ninja feminino — variante de personagem B
- Mesmas possibilidades fundamentais de progressão e acesso a conteúdo.
- Estilo visual, silhueta, equipamento e animações próprios.
- Pode ter uma técnica especial distinta, definida por balanceamento e teste, sem presumir inferioridade ou vantagem automática por gênero.
- A escolha de personagem não deve bloquear fases, itens essenciais ou modos.

### Base técnica comum
- Estados mínimos: idle, walk/run, jump, attack, combo, dodge, hit, block/parry, interact e defeat.
- Rig humanoide compatível com retargeting quando possível.
- Colisores separados do mesh visual.
- Controles touch: analógico virtual, ataque, esquiva/salto e interação; remapeamento futuro.
- Acessibilidade futura: sensibilidade, tamanho/posição dos botões e opção de reduzir efeitos.

## Catálogo inicial de inimigos

| Arquétipo | Comportamento | Contrajogo |
|---|---|---|
| Oni soldado | Avança e golpeia lentamente | Esquiva e ataque pelas costas |
| Kappa | Ataca perto da água e tenta agarrar | Interromper investida e explorar terreno |
| Tengu | Voa, recua e mergulha em ataque | Janela de vulnerabilidade após mergulho |
| Aranha yokai | Salta, prende área com teia | Mobilidade e destruição de teias |
| Samurai espectral | Bloqueia e contra-ataca | Quebrar guarda e variar ritmo |
| Kitsune corrompida | Ilusões e deslocamentos rápidos | Identificar a sombra/posição verdadeira |

Os inimigos devem ter telegraph visual/sonoro antes de ataques fortes, hitboxes previsíveis e dificuldade escalonada. Evitar surgimento injusto fora da câmera ou dano sem sinalização.

## Chefes iniciais

1. **General Oni — chefe da Vila do Vale:** luta em arenas legíveis, golpes pesados, investida e segunda fase com área de impacto. Ponto fraco exposto após ataque pesado.
2. **Serpente do Rio — chefe da região alagada:** alterna submersão, ataque em linha e uso de partes do cenário; pedras e margens criam rotas seguras.
3. **Guardião do Templo — chefe de encerramento do primeiro arco:** usa padrões rítmicos, barreiras e invocações; cenário contém mecanismos que permitem desativar proteções.

Cada boss precisa de introdução curta, barra de vida, fases reconhecíveis, janelas de contra-ataque, condição de vitória e recompensa. A dificuldade deve ser ajustável.

## Interação com o cenário

A interação deve ter consequência observável na jogabilidade, não ser apenas decoração.

- **Bambu e vegetação:** cortar para abrir caminho, revelar itens ou criar ruído que atraia inimigos.
- **Caixas e barris:** empurrar, quebrar ou usar como cobertura/obstáculo.
- **Lanternas e braseiros:** acender, apagar ou derrubar para iluminar, distrair ou ativar mecanismos.
- **Alavancas e placas de pressão:** abrir portões, pontes e atalhos.
- **Pontes e cordas:** atravessar, baixar ou criar rotas alternativas; quedas devem ter regras claras.
- **Armadilhas:** ativar contra inimigos ou desarmar.
- **Água:** alterar movimento e abrir encontros específicos, sem afogar o jogador sem aviso.
- **Segredos:** paredes frágeis, trilhas escondidas, baús e colecionáveis.

Todo objeto interativo deve possuir estado explícito (intacto/ativado/quebrado/aberto), feedback visual e sonoro, alcance de interação, cooldown quando necessário e validação de colisão. Ações irreversíveis no progresso precisam de confirmação quando aplicável.

## Primeira fatia jogável (vertical slice)

A primeira entrega funcional não tentará construir o jogo inteiro. Deve conter:

1. Menu simples para escolher ninja masculino ou feminino.
2. Uma arena compacta na Vila do Vale.
3. Movimento, câmera, ataque básico, esquiva e interação.
4. Dois inimigos: Oni soldado e Tengu.
5. Um encontro de chefe simplificado: General Oni, com duas fases.
6. Três interações ambientais: cortar bambu, abrir portão por alavanca e quebrar barril.
7. HUD mínima: vida, energia, objetivo e indicação de interação.
8. Reinício da arena e vitória/derrota reproduzíveis.

A fatia deve funcionar offline, sem chaves de serviços externos e sem exigir login.

## Produção de assets com Tripo/Meshy

### Ordem recomendada
1. Kit modular da Vila do Vale (casa, telhado, portão, ponte, bambu, árvore, pedra, barril, lanterna).
2. Dois ninjas humanoides com silhuetas distintas e rigs adequados.
3. Oni soldado e Tengu.
4. General Oni como primeiro boss.
5. Efeitos e props secundários.

### Prompt base de identidade visual
`Stylized Japanese fantasy action-adventure game asset, polished low-poly 3D art direction, readable silhouette, clean quad-based topology where possible, hand-painted PBR materials, restrained color palette, consistent scale, game-ready, optimized for mobile, no background, centered asset.`

### Prompt — ninja masculino
`Full-body male shinobi hero for a stylized Japanese fantasy action game, agile athletic silhouette, layered charcoal and indigo cloth armor, muted crimson sash, half face mask, practical shin guards, short katana and kunai, neutral A-pose for humanoid rigging, clear separated limbs, low-poly game-ready model, clean topology, PBR textures, no weapon clipping, no base or scenery.`

### Prompt — ninja feminino
`Full-body female shinobi hero for a stylized Japanese fantasy action game, agile athletic silhouette and practical layered charcoal, deep teal and indigo shinobi clothing, muted crimson sash, fitted face mask, practical arm and shin guards, short katana and kunai, neutral A-pose for humanoid rigging, clear separated limbs, low-poly game-ready model, clean topology, PBR textures, no exaggerated proportions, no weapon clipping, no base or scenery.`

### Prompt — Oni soldado
`Stylized Japanese yokai oni foot soldier enemy, broad readable silhouette, weathered dark red skin, small horns, rough armor plates, heavy wooden club, neutral pose, low-poly mobile game character, clean topology, PBR textures, riggable humanoid anatomy, isolated asset.`

### Prompt — Tengu
`Stylized Japanese tengu yokai enemy for a fantasy action game, lean humanoid bird-like silhouette, feathered wings, dark red tengu mask, layered dark robes, talon feet, wings spread in a neutral rigging pose, low-poly mobile game character, clean topology, PBR textures, isolated asset.`

### Prompt — General Oni (boss)
`Large imposing Japanese oni warlord boss for a stylized fantasy action game, massive but readable humanoid silhouette, two curved horns, layered ceremonial armor, heavy kanabo club, dark crimson and aged bronze materials, neutral A-pose with separated limbs for rigging, low-poly optimized game model, clean topology, PBR textures, no base or scenery.`

### Prompt — bambuzal interativo
`Modular clump of Japanese bamboo for a stylized low-poly 3D action game, several separate stalks with clear cut points, simple leaves, optimized geometry, PBR materials, pivot at ground level, game-ready mobile asset, isolated on transparent or plain background.`

### Prompt — barril destrutível
`Single traditional wooden Japanese sake barrel prop for a stylized low-poly game, clear wooden staves and rope bands, separate breakable lid if supported, optimized geometry, PBR materials, game-ready mobile asset, isolated object.`

### Regras de exportação e validação
- Preferir GLB/glTF para integração inicial com Three.js/WebView; manter fontes editáveis quando disponíveis.
- Solicitar escala e pivô coerentes; aplicar transformações e verificar orientação de eixos.
- Texturas com resolução inicial modesta (ex.: 512–1024 px por material), reduzindo se necessário após medição.
- Evitar materiais excessivos, transparência desnecessária, malhas muito densas e texturas enormes.
- Verificar licença e termos comerciais da ferramenta e do plano usado antes de distribuição.
- Rigging e animações devem ser testados em cada personagem; modelo estático não é personagem jogável.
- Não incorporar chave de API do Tripo/Meshy no APK, JavaScript ou repositório público.

## Arquitetura técnica incremental

- Manter a cena 3D isolada do protótipo 2D.
- Separar dados de personagens, inimigos, chefes, itens, interações e fases de código de renderização.
- Usar máquina de estados para jogador e IA; evitar lógica de combate espalhada por callbacks.
- Separar mesh visual, collider, hitbox e área de interação.
- Implementar primeiro uma arena com primitivas/placeholders e substituir assets um por vez.
- Avaliar Three.js + GLB/glTF como caminho inicial para validar no WebView existente; decidir engine definitiva só após benchmark.
- Não adicionar dependência externa de runtime sem teste e justificativa.

## Critérios de aceitação no Android

Aparelho de referência: Motorola Moto G04s XT2421-6, Android 14, build ULAS34.89-208-4.

Testes necessários:
- abertura e retorno ao menu sem travar;
- controles touch responsivos em orientação suportada;
- taxa de quadros, memória, aquecimento e consumo medidos em sessões repetidas;
- colisões e interações consistentes;
- nenhum crash ao reiniciar, vencer ou perder;
- carregamento sob demanda e liberação de recursos;
- teste em modo econômico/baixa qualidade.

Não declarar compatibilidade ou desempenho aprovados antes de testar no aparelho físico.

## Fora do escopo desta etapa

- Multiplayer online, mundo aberto, monetização, loja e login.
- Geração automática de assets dentro do telefone.
- AR/realidade aumentada como requisito do jogo.
- Publicação em loja ou merge na branch principal.

## Próxima sequência de implementação

1. Construir protótipo de seleção de personagem e controlador de jogo.
2. Criar arena de combate e interações com placeholders.
3. Implementar IA básica do Oni e Tengu.
4. Implementar General Oni como primeiro boss.
5. Substituir placeholders por assets GLB aprovados.
6. Medir e otimizar no Moto G04s antes de ampliar o conteúdo.
