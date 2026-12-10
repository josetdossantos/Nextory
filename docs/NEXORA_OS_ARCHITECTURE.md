# NEXORA OS — Arquitetura-alvo e plano de implementação

**Status:** proposta técnica inicial para revisão  
**Base escolhida:** Android Open Source Project (AOSP)  
**Segurança:** autoridade lógica NEXORA independente, integrada aos pontos reais de enforcement do sistema  
**Escopo de produto:** plataforma multi-form-factor (smartphone, tablet, desktop e dispositivos especializados)

## 1. Decisões fundamentais

1. A NEXORA OS será uma distribuição derivada do AOSP, não um sistema escrito do zero.
2. O NEXORA Security Core terá políticas, identidade, consentimento, escopos, quotas e auditoria próprios.
3. A segurança NEXORA complementará — nunca desativará — UID/GID, sandbox Linux, SELinux em enforcing, seccomp, Verified Boot, criptografia e demais controles nativos disponíveis.
4. Nenhum módulo NEXORA poderá conceder a si mesmo privilégios nem executar operações privilegiadas fora do fluxo governado.
5. “Universal” significa arquitetura e produtos adaptáveis a diferentes classes de hardware. Não significa que uma única imagem funcione em qualquer dispositivo: cada produto exige kernel, drivers, HAL, firmware, boot chain e validação compatíveis.
6. A evolução será incremental, com protótipos reproduzíveis, testes automatizados e revisão humana antes de alterações de alto impacto.

## 2. Arquitetura em camadas

### L0 — Hardware, boot e confiança
- CPU ARM64 e x86_64 inicialmente; outras arquiteturas somente após avaliação.
- Bootloader, firmware, TEE/StrongBox quando disponíveis, armazenamento seguro e cadeia de inicialização verificada.
- Chaves de assinatura e material de produção fora do repositório e dos workers de CI.
- Inventário de suporte por dispositivo: SoC, kernel, device tree, drivers, firmware, partições e estado de desbloqueio.

### L1 — Kernel e isolamento
- Kernel Linux fornecido pela base AOSP/GKI e integração específica do fornecedor quando necessária.
- UID/GID, namespaces e controles de processo aplicáveis, cgroups, seccomp e SELinux enforcing.
- Nenhuma funcionalidade NEXORA poderá depender de desativar SELinux ou enfraquecer o sandbox.
- Módulos de kernel e drivers somente quando houver necessidade comprovada, revisão de segurança e compatibilidade.

### L2 — Hardware Abstraction e compatibilidade
- HALs e interfaces estáveis do Android, VINTF e separação system/vendor.
- Adaptadores por classe de dispositivo e por fabricante.
- Contratos versionados para câmera, áudio, sensores, GPU, energia, conectividade e armazenamento.
- Matriz de compatibilidade e testes CTS/VTS aplicáveis conforme o objetivo de compatibilidade escolhido.

### L3 — Plataforma Android/AOSP
- Android Framework, ART, Binder IPC, Package Manager, serviços de sistema, armazenamento, rede e gerenciamento de energia.
- Manter mecanismos Android de instalação, assinatura, sandbox e permissões.
- NEXORA System Services serão integrados por APIs internas controladas, sem conceder acesso irrestrito a apps comuns.
- Preferir extensões modulares e pontos de integração documentados; manter um registro das divergências em relação ao AOSP upstream.

### L4 — NEXORA Security Core (autoridade lógica central)
Componentes:
- **Identity & Session Authority:** identidade autenticada do usuário, sessão, ator, processo e origem da solicitação.
- **Policy Decision Point (PDP):** decisão central baseada em ator, capacidade, recurso, finalidade, contexto, risco, escopo, tempo e quota.
- **Consent & Approval Service:** consentimento explícito, específico, informado, expirável e não reutilizável.
- **Policy Registry:** políticas versionadas, assinadas e com histórico de mudanças.
- **Audit Ledger:** eventos append-only, integridade verificável, minimização de dados e redação de segredos.
- **Risk Engine:** classificação conservadora de impacto, reversibilidade e sensibilidade.
- **Quota & Revocation Manager:** limites de uso, revogação imediata e expiração.

**Importante — autoridade central não é um único ponto de verificação no UI.** A decisão é centralizada logicamente, mas o enforcement precisa ocorrer nos pontos confiáveis que protegem cada recurso: serviços Android, Binder, adaptadores privilegiados e políticas SELinux/kernel. Um app ou agente não pode simplesmente deixar de chamar uma biblioteca NEXORA e acessar diretamente o recurso.

### L5 — NEXORA Runtime e capacidades
- Operation Gateway obrigatório para operações privilegiadas.
- Sandboxes de execução/build com limites de CPU, RAM, disco, tempo e rede.
- Code Intelligence, App Builder, Testing Lab, System Doctor, Repair Engine e Recovery Engine.
- Drivers/adaptadores de operações com allowlists e contratos tipados.
- Plugins e agentes são não confiáveis por padrão; recebem capacidades mínimas e temporárias.

### L6 — Experiência e ecossistema
- Interface adaptável a telefone, tablet, desktop e telas especializadas.
- Gerenciador de apps, workspace, notificações e configurações NEXORA.
- Voz e avatar 3D/AR como clientes da mesma camada governada.
- SDK e APIs públicas com permissões declarativas e sandbox.
- Distribuição de apps e atualizações assinadas, com rollback e proveniência.

## 3. Modelo de autorização

Fluxo obrigatório:

`request → authenticate actor → resolve resource → classify risk → evaluate policy → obtain consent if required → enforce at resource boundary → execute → verify → audit`

Cada pedido deverá conter, no mínimo:
- requestId único e proteção contra replay;
- identidade autenticada do ator e sessão;
- capability e finalidade declarada;
- recurso e escopo exatos;
- nível de acesso (read/write/execute/admin);
- contexto (usuário, dispositivo, estado do app e origem);
- risco e reversibilidade;
- expiração, quota e referência de consentimento quando exigida.

Regras:
- deny-by-default; campos ausentes ou ambíguos resultam em negação.
- menor privilégio e escopo mínimo.
- revalidar autorização no momento do uso para reduzir TOCTOU.
- aprovação é vinculada à operação exata, expira e não pode ser reutilizada.
- operações destrutivas, publicação, instalação privilegiada, acesso a dados pessoais e alterações de segurança exigem aprovação explícita.
- nenhuma IA pode alterar políticas, criar grants ou aprovar a própria solicitação.
- auditoria não deve armazenar conteúdo pessoal desnecessário, tokens ou segredos.

### Integração com Android

O NEXORA Permission Manager atual é um protótipo in-process em Node.js. Ele não é uma fronteira de segurança do Android. A evolução para OS exigirá um serviço privilegiado implementado e integrado no AOSP, identidade autenticada e enforcement em cada caminho de acesso relevante.

O modelo NEXORA será uma camada adicional de política. Permissões Android, AppOps, Package Manager, UID/GID e SELinux continuarão ativos. Se qualquer camada negar, a operação será negada.

## 4. Arquitetura multi-dispositivo

Manter um núcleo comum e produtos separados:

| Perfil | Arquitetura inicial | Observações |
|---|---|---|
| Smartphone | ARM64 | Exige device tree, kernel, HAL, firmware e cadeia de boot por modelo |
| Tablet | ARM64 | Reutiliza componentes comuns, com perfil de tela/energia |
| Desktop | x86_64 primeiro; ARM64 depois | AOSP/Cuttlefish como protótipo; validar experiência de teclado, mouse e janelas |
| Dispositivo especializado/IoT | ARM64 ou arquitetura validada | Somente produtos com requisitos, drivers e superfície de ataque definidos |

Cada perfil terá manifesto de produto, configuração de build, políticas de segurança, conjunto de HALs, testes e matriz de compatibilidade. Não prometer suporte universal sem evidência por dispositivo.

## 5. Estratégia de implementação por fases

### Fase 0 — Preparação e decisões (agora)
- Aprovar esta arquitetura como proposta-base.
- Registrar ADRs: base AOSP, modelo de segurança, estratégia multi-form-factor e política de upstream.
- Criar threat model inicial e inventário de requisitos legais/licenças.
- Definir workstation de build Linux e armazenamento.
- Selecionar um alvo de emulador Cuttlefish antes de qualquer aparelho físico.

**Saída:** arquitetura revisada, ADRs, threat model, critérios de aceite e ambiente de build documentado.

### Fase 1 — Protótipo AOSP reproduzível
- Fixar uma release/manifest AOSP suportada; evitar depender de branch móvel sem pin de revisão.
- Sincronizar fonte com Repo e registrar manifest/revisão exata.
- Construir primeiro um alvo Cuttlefish x86_64 userdebug.
- Inicializar imagem, validar boot, logs, serviços e atualização de build.
- Guardar artefatos, hashes, SBOM e proveniência do build.

**Saída:** imagem AOSP de referência reproduzível em emulador, sem alterações de segurança.

### Fase 2 — NEXORA Security Core v1
- Definir contratos tipados de identidade, capacidade, recurso, decisão e auditoria.
- Evoluir o protótipo atual: identidade autenticada, armazenamento durável, políticas versionadas, aprovações assinadas, revogação, quotas e proteção contra replay/TOCTOU.
- Definir o serviço de sistema NEXORA e seus limites de privilégio.
- Integrar primeiro um recurso demonstrativo de baixo risco em um único caminho de serviço.
- Testar bypass, spoofing de identidade, confused deputy, corrida, replay, falha do serviço e auditoria.

**Saída:** prova de que requisições não autorizadas não alcançam o adaptador protegido e que a negação nativa continua efetiva.

### Fase 3 — Integração de plataforma
- Implementar interfaces NEXORA nos serviços Android selecionados.
- Mapear permissões Android/AppOps para capacidades NEXORA sem reduzir controles nativos.
- Definir política SELinux dedicada, mínima e em enforcing.
- Testar Binder caller identity e fronteiras entre apps, serviços e vendor.
- Criar tela de consentimento e painel de auditoria.

**Saída:** fluxo completo de autorização em recurso real, com testes positivos e negativos.

### Fase 4 — Experiência e capacidades
- Interface NEXORA System UI e configurações.
- Instalação/gerenciamento de apps e SDK.
- App Builder em sandbox, testes e distribuição assinada.
- Diagnóstico read-only antes de qualquer reparo.
- Reparos reversíveis com diff, backup, aprovação e rollback.

**Saída:** produto demonstrável que cria e testa um app simples e executa diagnóstico limitado com autorização.

### Fase 5 — Primeiro hardware
- Selecionar um dispositivo com suporte verificável de kernel, vendor, firmware e bootloader.
- Avaliar desbloqueio, partições dinâmicas, AVB, compatibilidade de rádio/câmera/GPU e riscos de perda de dados.
- Criar build específico e plano de recuperação do aparelho.
- Testes CTS/VTS aplicáveis, estabilidade, energia, rede, câmera, áudio e atualização OTA.
- Não instalar em aparelho de uso diário antes de existir método de recuperação validado.

**Saída:** protótipo em hardware de laboratório, com procedimento de retorno à imagem original.

### Fase 6 — Expansão universal
- Criar produtos separados para tablet, desktop e dispositivos especializados.
- Automatizar matriz de compatibilidade e testes por perfil.
- Definir canais de atualização, assinatura, rollback e suporte de segurança.
- Só declarar compatibilidade depois de testes por modelo e versão.

## 6. Requisitos de build e infraestrutura

A compilação AOSP é muito mais pesada que compilar um APK. A documentação oficial atual recomenda workstation Linux x86_64, cerca de 400 GB livres e pelo menos 64 GB de RAM para a experiência de build completa. Portanto:
- não tentar compilar AOSP completo dentro do celular;
- usar workstation Linux ou runner dedicado compatível;
- começar com Cuttlefish e builds incrementais;
- manter builds Android APK atuais separados do pipeline AOSP;
- nunca armazenar chaves privadas de release no Git;
- fixar manifest, toolchain e dependências para reprodutibilidade.

## 7. Segurança, qualidade e critérios de aceite

Nenhuma fase é concluída somente por compilar ou exibir uma tela. Exigir:
- testes de autorização permitida e negada;
- testes de isolamento entre apps e serviços;
- SELinux enforcing e ausência de permissões amplas não justificadas;
- verificação de assinatura, Verified Boot/AVB conforme o alvo e atualização segura;
- análise de dependências, SBOM e proveniência;
- testes de falha, rollback e recuperação;
- logs sem segredos e com retenção definida;
- revisão de licenças AOSP e componentes de terceiros;
- relatório de limitações e matriz real de dispositivos suportados.

## 8. Riscos e decisões ainda abertas

1. **Primeiro dispositivo físico:** não escolher até confirmar suporte AOSP, kernel, vendor e possibilidade segura de recuperação.
2. **Versão AOSP:** fixar uma release estável e sua revisão no início da Fase 1; não assumir que o Android 14 será a base final.
3. **Compatibilidade Android:** AOSP não inclui automaticamente Google Mobile Services nem garante certificação Android/Play. Isso exige requisitos e acordos próprios.
4. **Enforcement:** uma política NEXORA no app não protege caminhos de acesso diretos. A integração em serviços confiáveis e políticas do sistema é obrigatória.
5. **Universalidade:** cada arquitetura e dispositivo amplia custos de drivers, testes, manutenção e segurança.
6. **Recursos humanos e computacionais:** build, manutenção de forks AOSP e suporte de hardware exigem infraestrutura e capacidade contínuas.

## 9. Relação com o repositório atual

O repositório Nextory/NEXORA continua sendo o núcleo de engenharia e governança. O Permission Manager e Operation Gateway atuais são protótipos de domínio em Node.js; não serão apresentados como componentes privilegiados do sistema operacional.

Evolução sugerida:
- preservar o core atual como modelo de contratos e testes;
- criar documentação ADR e threat model;
- adicionar diretório de arquitetura AOSP e manifests de produto somente após a Fase 0;
- manter o protótipo Android existente como cliente/console até existir a imagem NEXORA OS;
- separar pipeline de APK, pipeline de testes do core e pipeline de build AOSP.

## 10. Referências oficiais

- AOSP architecture: https://source.android.com/docs/core/architecture
- AOSP setup and requirements: https://source.android.com/docs/setup/start/requirements
- AOSP build: https://source.android.com/docs/setup/build/building
- AOSP partitions and Treble: https://source.android.com/docs/core/architecture/partitions
- Android security features: https://source.android.com/docs/security/features
- SELinux in Android: https://source.android.com/docs/security/features/selinux
- Application Sandbox: https://source.android.com/docs/security/app-sandbox

---
Este documento define uma proposta de arquitetura e um plano de trabalho. Não afirma que uma imagem NEXORA OS já foi construída, que um dispositivo está suportado ou que os controles de segurança propostos já foram implementados.
