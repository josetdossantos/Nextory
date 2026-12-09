# Ninja Shobu — Vila do Vale 3D (experimento 0.1.0)

## Objetivo
Adicionar uma prévia tridimensional independente ao protótipo Ninja Shobu, sem substituir nem alterar a experiência 2D existente em `app/src/main/assets/game/index.html`.

## Conteúdo da cena
- Terreno, caminhos e praça central;
- casas estilizadas com telhados;
- portão torii, árvores low-poly, colinas, pedras e cercas;
- lago, pedras de travessia e lanternas;
- câmera orbital com controle por toque/arraste e zoom;
- geometria procedural local, sem downloads de modelos ou chaves/API externas.

## Compatibilidade e limites
- Implementação WebGL 1, sem bibliotecas externas e sem dependências Gradle adicionais.
- Resolução de renderização limitada a 1,25x o pixel ratio para reduzir carga em aparelhos modestos.
- Se WebGL não estiver disponível, a prévia informa a limitação; o jogo 2D original continua acessível pelo menu da NEXORA.
- Esta é uma cena de validação visual, não um nível jogável nem um pacote final de arte.
- A cena deve ser testada no Moto G04s (Android 14) antes de ser integrada ao fluxo normal do jogo.

## Próximas etapas
1. Validar carregamento, rotação, zoom, estabilidade e aquecimento no aparelho de referência.
2. Comparar FPS e consumo com a cena 2D atual.
3. Definir direção artística do jogo com referências aprovadas.
4. Substituir gradualmente blocos procedurais por modelos GLB/glTF próprios, otimizados e licenciados.
5. Só então avaliar integração de personagens, colisões, navegação e engine 3D.

## Preservação
A cena está isolada em `app/src/main/assets/game3d/index.html`. O protótipo 2D, suas rotinas de progresso e a configuração Android/Gradle não são modificados por esta entrega.
