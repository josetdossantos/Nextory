# Pesquisa e arquitetura — NEXORA OS

**Data da pesquisa:** 9 de dezembro de 2026  
**Estado:** especificação inicial vinculada ao protótipo Buildroot; decisões ainda sujeitas a testes.

## 1. O que aprendemos com a criação do Android

A trajetória pública do Android mostra uma estratégia incremental e colaborativa:

- 2003: Android Inc. foi fundada para desenvolver software/plataforma para dispositivos móveis.
- 2005: Google adquiriu Android Inc.
- 5 de novembro de 2007: Google e outras empresas anunciaram a Open Handset Alliance e a plataforma Android como uma pilha móvel integrada.
- 21 de outubro de 2008: Google anunciou a publicação do código que equipava o primeiro aparelho.
- 23 de setembro de 2008: Android 1.0 foi lançado; o T-Mobile G1/HTC Dream chegou ao mercado em outubro daquele ano.

A lição não é copiar o Android inteiro de uma vez. É integrar componentes existentes, estabelecer uma arquitetura comum, criar ferramentas para desenvolvedores, trabalhar com parceiros e validar primeiro em hardware conhecido.

Fontes:
- Open Handset Alliance, anúncio de 5/11/2007: https://www.openhandsetalliance.com/press_110507.html
- Google Open Source Blog, liberação do código Android em 21/10/2008: https://opensource.googleblog.com/2008/10/android-open-source-cell-phone.html
- AOSP — arquitetura da plataforma: https://developer.android.com/guide/platform
- AOSP — perguntas frequentes e filosofia de código aberto: https://source.android.com/docs/setup/about/faqs

## 2. Componentes livres que podemos estudar e reutilizar

| Projeto | Função no sistema | Uso previsto |
|---|---|---|
| Linux Kernel | Kernel, processos, memória, drivers e segurança | Base inicial do NEXORA OS |
| Buildroot | Gera toolchain, kernel e root filesystem para sistemas embarcados | Protótipo bootável x86_64 em QEMU |
| BusyBox | Utilitários Unix essenciais em um pacote compacto | Shell e comandos básicos |
| GNU toolchain / GCC / Binutils | Compilação e ferramentas de ligação | Construção de componentes nativos |
| QEMU | Emulação de hardware e execução de imagens | Testes sem tocar no celular |
| AOSP | Plataforma móvel Android de código aberto | Trilha futura para NEXORA Mobile |
| Linux From Scratch | Livro e método educativo para montar Linux a partir de fontes | Aprendizagem de dependências e montagem de sistema |
| OSDev Wiki | Guia de desenvolvimento de kernel próprio | Pesquisa futura, caso exista motivo para um kernel próprio |

Fontes:
- Buildroot: https://buildroot.org/downloads/manual/manual.html
- Linux From Scratch: https://linuxfromscratch.org/
- OSDev — criação de um sistema operacional: https://wiki.osdev.org/Creating_an_Operating_System
- Kernel Linux: https://docs.kernel.org/
- AOSP — baixar e compilar o código: https://source.android.com/docs/setup/start

## 3. Duas trilhas, dois objetivos

### A. NEXORA OS Core — primeiro protótipo

Sistema Linux próprio em termos de composição, identidade, configuração, serviços e experiência de uso, usando o kernel Linux e componentes livres. O primeiro alvo é QEMU x86_64. Buildroot gera uma imagem pequena e repetível.

Este protótipo não é Android e não executa APKs. Serve para testar a capacidade de a NEXORA organizar fontes, configurar toolchains, compilar kernel/rootfs, iniciar uma imagem virtual, coletar logs, testar e arquivar artefatos.

### B. NEXORA Mobile — trilha Android/AOSP

Uma variante móvel futura poderá partir do Android Open Source Project. AOSP já fornece kernel Android, HAL, runtime, framework e ferramentas de build, mas a adaptação a um telefone específico exige device tree, kernel compatível, drivers, firmware e componentes de fornecedor. Serviços Google proprietários não são automaticamente incluídos no AOSP.

O AOSP atual é grande: a documentação oficial pede estação Linux x86_64, mínimo de 64 GB de RAM e aproximadamente 400 GB livres para sincronização e compilação. Portanto, a primeira compilação AOSP deve ser feita em worker Linux remoto, com artefatos e logs retornando à NEXORA.

## 4. Restrições do aparelho de teste

O Motorola Moto G04s XT2421-6 / Android 14 é o aparelho de referência para testar o aplicativo NEXORA, não um alvo de instalação do NEXORA OS nesta fase.

O estado informado anteriormente é OEM unlocking desativado. Sem desbloqueio autorizado do bootloader, suporte técnico específico e imagens verificadas, não se deve tentar gravar firmware, substituir recovery, alterar partições ou instalar uma ROM. O primeiro teste será exclusivamente em QEMU. A trilha móvel começará em Cuttlefish/AOSP virtual.

## 5. Licenças e proveniência

Código público não significa código sem condições. Antes de incluir cada componente numa imagem distribuível, o pipeline deverá registrar:
- nome e versão;
- URL e commit/tag de origem;
- licença e avisos de copyright;
- patches locais;
- hashes dos arquivos e artefatos;
- obrigações de disponibilização do código-fonte correspondentes.

O AOSP é majoritariamente Apache 2.0, com exceções (incluindo componentes GPL). O kernel Linux é GPL-2.0-only; Buildroot e BusyBox têm suas próprias licenças. O inventário real deve ser gerado a partir dos pacotes efetivamente incluídos, não presumido por uma licença única.

## 6. Requisitos de segurança para o NEXORA OS

- boot e atualizações verificáveis por assinatura;
- root filesystem mínimo e atualizações atômicas/recuperáveis;
- separação entre serviços privilegiados e aplicativos;
- Permission Manager + Operation Gateway para operações administrativas;
- menor privilégio e consentimento explícito;
- logs de auditoria sem segredos;
- nenhum token pessoal ou chave privada dentro do APK, imagem pública ou repositório;
- nenhuma execução de código remoto arbitrário;
- builds isolados, artefatos com SHA-256 e testes de inicialização.

## 7. Critérios de aceite do primeiro teste

1. Buildroot fixado e download reproduzível.
2. Build gera kernel `bzImage` e root filesystem `rootfs.ext2`.
3. QEMU inicia a imagem x86_64.
4. O console registra `NEXORA OS BOOTED`.
5. CI publica imagem, log e SHA-256 como artefatos de teste.
6. Nenhuma alteração é feita no telefone físico.

## 8. Próximas etapas

1. Fazer o workflow Buildroot/QEMU passar.
2. Inspecionar o log de boot e validar shell, memória, processos e montagem do filesystem.
3. Criar serviços nativos NEXORA e uma interface de demonstração.
4. Integrar a NEXORA Studio a um orquestrador de build remoto, com credenciais curtas e isolamento.
5. Preparar estudo AOSP/Cuttlefish separado, sem misturar a trilha Android com o protótipo Linux.
6. Só então avaliar requisitos e compatibilidade de um alvo ARM real.
