# NEXORA OS — protótipo inicial

**Estado:** experimento de sistema operacional Linux para QEMU; não é firmware de celular e ainda não é uma distribuição pronta para uso diário.

## Objetivo

Criar uma base inicial do NEXORA OS aproveitando componentes livres e auditáveis, em vez de tentar reimplementar imediatamente um kernel inteiro. O primeiro marco é uma imagem Linux mínima x86_64 que inicializa em uma máquina virtual QEMU e identifica-se como NEXORA OS.

O Buildroot gera toolchain, kernel Linux, sistema de arquivos raiz e, quando configurado, componentes de boot para sistemas embarcados. Esta primeira experiência usa a configuração oficial `qemu_x86_64_defconfig` como ponto de partida.

## Escopo do marco 0

- Buildroot 2026.11 fixado como versão de construção.
- Kernel Linux configurado pelo perfil QEMU x86_64 do Buildroot.
- BusyBox e root filesystem gerados pelo Buildroot.
- Identidade NEXORA em `/etc/os-release`, `/etc/issue` e banner de inicialização.
- Inicialização automatizada e smoke test em QEMU no GitHub Actions.
- Hash SHA-256 dos artefatos de imagem para rastreabilidade.

## Construir localmente

Requisitos: Linux x86_64, compilador C, make, ferramentas de download/extração e dependências de host do Buildroot. Para executar o teste virtual, instale QEMU System x86.

```sh
bash nexora-os/scripts/build-qemu.sh
```

Os resultados ficam em `nexora-os/output/images/` (kernel e imagem de filesystem). O script baixa a versão fixada do Buildroot para `.cache/buildroot/`.

Para inicializar manualmente (após instalar QEMU):

```sh
qemu-system-x86_64 \
  -machine accel=tcg -m 512 \
  -kernel nexora-os/output/images/bzImage \
  -drive file=nexora-os/output/images/rootfs.ext2,if=virtio,format=raw \
  -append "root=/dev/vda rootwait console=ttyS0" \
  -nographic -no-reboot
```

## Decisões de arquitetura

1. **Kernel reutilizado primeiro:** Linux fornece gerenciamento de memória, processos, drivers e isolamento. Um kernel próprio só será avaliado depois de existir uma necessidade técnica demonstrada.
2. **Camadas separadas:** kernel, root filesystem, serviços, interface e aplicativos devem permanecer módulos identificáveis.
3. **Segurança desde o início:** sem execução remota arbitrária, sem credenciais no sistema de build, sem permissões privilegiadas implícitas. Operações administrativas futuras deverão passar pelo Permission Manager e Operation Gateway da NEXORA.
4. **Build reproduzível:** versão do Buildroot fixada, logs, hash de artefatos e validação em QEMU.
5. **Sem instalação física nesta fase:** nenhuma partição, bootloader ou firmware de telefone será alterado.

## Trilha móvel — Android/AOSP

O protótipo Buildroot é um sistema Linux mínimo para validar o pipeline de criação de SO. Ele **não executa aplicativos Android** e não substitui o AOSP.

Uma trilha separada deverá avaliar uma distribuição móvel baseada no Android Open Source Project (AOSP), começando por um alvo virtual Cuttlefish. A documentação atual do AOSP exige uma estação Linux x86_64, pelo menos 64 GB de RAM e aproximadamente 400 GB livres para sincronizar e compilar a árvore completa. Por isso, a compilação AOSP deve ocorrer inicialmente em worker Linux remoto, e não no Moto G04s nem dentro do processo Android da NEXORA.

## Próximos marcos

- **M0:** kernel Linux + root filesystem inicializam em QEMU.
- **M1:** inventário do hardware virtual, logs de boot, shell e serviços mínimos.
- **M2:** interface gráfica própria e gerenciador de configurações.
- **M3:** Permission Manager, atualizações verificadas, partições/artefatos assinados e recuperação.
- **M4:** avaliação AOSP/Cuttlefish para uma variante móvel NEXORA.
- **M5:** somente após suporte comprovado, avaliar dispositivos físicos e drivers específicos.

## Licenças

Buildroot, kernel Linux, BusyBox e cada pacote mantêm suas próprias licenças. A distribuição deve incluir inventário de componentes, avisos e fontes correspondentes conforme cada licença (por exemplo, GPL-2.0 para o kernel Linux; BusyBox é GPL-2.0; Buildroot é GPL-2.0-or-later). A identidade e os componentes originais NEXORA terão licença definida separadamente. Não presumir que todo código disponível publicamente tem a mesma licença.
