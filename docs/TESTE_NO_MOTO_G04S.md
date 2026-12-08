# Plano de teste — Moto G04s / Android 14

1. Baixar o APK debug no artefato do GitHub Actions.
2. Instalar e abrir NEXORA.
3. Navegar pelo Studio e abrir Ninja Shobu.
4. Testar movimento, ataque, esquiva, técnica especial, menus e salvamento do jogo.
5. Voltar ao NEXORA e confirmar estabilidade do WebView.
6. Acionar Status do aparelho e conferir os dados básicos exibidos.
7. Acionar Ver apps e confirmar que lista apenas atalhos visíveis.
8. Acionar Escolher arquivos; cancelar e depois selecionar um arquivo de teste não sensível. A seleção não implica leitura automática.
9. Abrir Auditoria e verificar os registros locais.
10. Testar rotação, retorno do segundo plano, ausência de rede e uso por 10–15 minutos.

Registrar etapa, resultado esperado, resultado observado e eventual erro sem compartilhar dados pessoais.


## Testes adicionais de gráficos e desempenho do NINJA SHOBU

11. Em Ajustes, selecionar cada perfil: Automático, Desempenho, Equilibrado e Qualidade.
12. Confirmar que o rótulo do perfil muda e permanece após fechar e reabrir o jogo.
13. Em cada perfil, observar nitidez, fluidez, aquecimento e consumo de bateria durante a mesma sequência de combate.
14. Testar a opção Resolução HD ligada e desligada em conjunto com os perfis.
15. Repetir a sequência por pelo menos 10 minutos e registrar quedas de quadros, travamentos ou recarregamento da tela.
16. Confirmar que o perfil Automático reduz a resolução quando o jogo fica pesado e recupera a qualidade quando há folga.

**Referência do aparelho:** tela HD+ 1612 × 720; não usar resolução interna 4K como meta no Moto G04s. A meta inicial é estabilidade próxima de 30 FPS no perfil Desempenho/Automático; 60 FPS é uma meta a avaliar em aparelhos mais fortes e não deve ser prometida antes da medição.

**Dados para feedback:** nome do perfil, tempo de teste, se houve aquecimento perceptível, se o jogo travou, e uma descrição do momento em que ocorreu. Não é necessário enviar identificadores do aparelho, contas ou dados pessoais.
