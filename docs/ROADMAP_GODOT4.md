# Migração Ninja Shobu para Godot 4

## Decisão arquitetural aprovada

- NEXORA permanece Kotlin/Android e mantém seu próprio APK.
- Ninja Shobu passa a ter projeto-fonte Godot 4 independente e seu próprio APK.
- A integração entre os apps será por contratos explícitos (deep links/intents e APIs versionadas, quando necessárias), nunca por acesso irrestrito aos dados privados de outro app.

## Fases

### Fase 0 — Fundação
- [x] Criar projeto Godot separado.
- [x] Configurar renderer Compatibility.
- [x] Criar arena 3D e controlador provisório.
- [ ] Validar importação e execução headless no CI.
- [ ] Validar exportação Android com templates oficiais.

### Fase 1 — Vertical slice jogável
- [ ] Personagem humanoide original, proporções humanas, rig e animações.
- [ ] Controles táteis e câmera de terceira pessoa.
- [ ] Ataque leve/pesado, esquiva, bloqueio e alvo de treino.
- [ ] Áudio, efeitos e interface de jogo.

### Fase 2 — Conteúdo e persistência
- [ ] Save local com versionamento e migrações.
- [ ] Conteúdo modular com manifesto e hashes.
- [ ] Assinatura/verificação de atualizações inspirada no TUF.
- [ ] PCK apenas para pacotes de recursos aprovados, depois de testes de integridade e colisão de caminhos.

### Fase 3 — Android e desempenho
- [ ] Exportar APK debug separado.
- [ ] Testar no Motorola Moto G04s / Android 14.
- [ ] Medir FPS, memória, aquecimento, consumo e tempo de carregamento.
- [ ] Otimizar LOD, texturas, sombras e resolução dinâmica conforme medições.

## Critérios de aceite

- Build reproduzível com versão fixa do Godot e templates.
- APK assinado para depuração, identificador próprio e SHA-256.
- Testes de inicialização e logs sem crash.
- Controles utilizáveis em tela tátil.
- Sem regressões no APK da NEXORA.
- Modelos finais não podem ser blocados ou infantilizados; usar anatomia e proporções humanas.
