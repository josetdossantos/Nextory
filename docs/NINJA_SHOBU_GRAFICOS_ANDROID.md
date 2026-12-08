# NINJA SHOBU — perfis gráficos e estratégia Android

Data: 2026-12-08

## Perfis gráficos adicionados ao protótipo atual

A tela Ajustes passa a oferecer quatro perfis:

- **Automático:** usa o teto adequado ao contexto e permite ao regulador de FPS reduzir ou recuperar a resolução do canvas.
- **Desempenho:** prioriza fluidez, com teto de resolução mais baixo e efeitos decorativos desativados.
- **Equilibrado:** limita a resolução intermediária, preservando uma boa leitura visual e margem para estabilidade.
- **Qualidade:** usa o maior teto disponível no perfil atual, mantendo o regulador como proteção quando a taxa de quadros cai.

Os limites são diferentes no WebView Android e no navegador. No app, os tetos de DPR são conservadores para evitar que a textura do mundo e o canvas consumam memória gráfica compartilhada em excesso. A opção HD continua separada e pode ser combinada com cada perfil. A escolha é persistida junto das configurações do jogo.

## Dispositivo-base de teste

O perfil de compatibilidade considera o Motorola Moto G04s:
- Unisoc T606 (2x Cortex-A75 + 6x Cortex-A55)
- GPU ARM Mali-G57 MP1
- 4 GB de RAM física
- Tela HD+ 1612 x 720, até 90 Hz
- Android 14

A resolução nativa da tela é HD+. Portanto, renderizar o jogo internamente em 4K não cria pixels físicos adicionais nesse aparelho e pode consumir memória e GPU sem benefício visível proporcional.

## Estratégia para a evolução 3D

O protótipo existente continua preservado como versão jogável 2D. A evolução para 3D será um módulo separado, com cenas e recursos próprios, até que o novo jogo seja validado.

A primeira configuração de referência será Godot 4.x com renderer Compatibility (OpenGL ES 3.0), para ampliar a compatibilidade com aparelhos de entrada. O renderer Mobile/Vulkan poderá ser avaliado como variante de maior qualidade para aparelhos que o suportem, após testes de driver e desempenho. A documentação oficial diferencia Compatibility para hardware antigo/baixo custo e Mobile para hardware Vulkan mais moderno.

## Metas de qualidade e desempenho

- 30 FPS estáveis como piso de validação no aparelho-base; buscar 60 FPS em aparelhos com maior margem.
- Resolução interna dinâmica e escala de renderização por perfil.
- Texturas comprimidas adequadas ao dispositivo, mipmaps e limites de tamanho.
- LOD para personagens, cenários e objetos distantes.
- Iluminação e sombras escaláveis; priorizar iluminação pré-calculada onde possível.
- Efeitos de partículas com limites por perfil.
- Carregamento de recursos por área/cena, evitando manter todo o mundo na memória.
- Testes de aquecimento, consumo de bateria, memória, travamentos e tempo de carregamento.

## Tamanho do pacote

A faixa de 200–500 MB é um orçamento possível para uma versão com conteúdo 3D substancial, não um requisito para inflar o APK. A distribuição deverá separar código, dados essenciais e pacotes opcionais de conteúdo, usando compressão e download por capítulos quando necessário. O tamanho final será decidido pela quantidade e qualidade dos recursos reais.

## Critério para promover o 3D

O módulo 3D só substituirá o jogo 2D quando:
1. compilar em APK;
2. abrir no Moto G04s sem falhas;
3. atingir a meta de estabilidade definida para o perfil de entrada;
4. manter controles táteis, combate e salvamento;
5. passar por testes em aparelhos de maior capacidade com qualidade visual superior.
