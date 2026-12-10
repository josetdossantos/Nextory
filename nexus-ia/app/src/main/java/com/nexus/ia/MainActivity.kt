package com.nexus.ia

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class MainActivity : Activity() {
    private val permissions = PermissionManager()
    private val agentRegistry = AgentRegistry.foundationDefaults()
    private lateinit var content: LinearLayout
    private lateinit var status: TextView
    private val prefs by lazy { getSharedPreferences("nexus_local", MODE_PRIVATE) }
    private val navy = Color.rgb(12, 18, 38)
    private val panel = Color.rgb(27, 38, 66)
    private val accent = Color.rgb(139, 125, 255)
    private val pale = Color.rgb(229, 234, 255)

    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); showHome() }

    private fun base(title: String, subtitle: String) {
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(navy); setPadding(22, 28, 22, 18) }
        root.addView(TextView(this).apply { text = "✦  NEXUS IA"; textSize = 13f; setTextColor(accent); typeface = Typeface.DEFAULT_BOLD })
        root.addView(TextView(this).apply { text = title; textSize = 27f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD; setPadding(0, 22, 0, 4) })
        root.addView(TextView(this).apply { text = subtitle; textSize = 14f; setTextColor(Color.LTGRAY) })
        status = TextView(this).apply { text = "NEXORA SUPER IA • Foundation 0.1.0"; textSize = 12f; setTextColor(Color.rgb(170, 190, 220)); setPadding(0, 16, 0, 12) }
        root.addView(status)
        val scroll = ScrollView(this)
        content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        val nav = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER; setPadding(0, 12, 0, 0) }
        listOf("Início", "Ferramentas", "Algoritmos", "Conhecimento").forEachIndexed { index, label ->
            nav.addView(Button(this).apply {
                text = label; textSize = 10f; isAllCaps = false
                setOnClickListener { when (index) { 0 -> showHome(); 1 -> showTools(); 2 -> showAlgorithms(); else -> showKnowledge() } }
            }, LinearLayout.LayoutParams(0, -2, 1f))
        }
        root.addView(nav)
        setContentView(root)
    }

    private fun card(title: String, description: String, action: (() -> Unit)? = null) {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(panel); setPadding(18, 16, 18, 16) }
        box.addView(TextView(this).apply { text = title; textSize = 17f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD })
        box.addView(TextView(this).apply { text = description; textSize = 13f; setTextColor(pale); setPadding(0, 7, 0, 0) })
        action?.let { box.setOnClickListener { it() }; box.isClickable = true }
        content.addView(box, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = 12 })
    }

    private fun record(message: String) {
        val old = prefs.getString("activity", "") ?: ""
        prefs.edit().putString("activity", (message + "\n" + old).take(3000)).apply()
    }

    private fun showHome() {
        if (!permissions.isAllowed(PermissionManager.Action.VIEW_HOME)) return
        base("Sua inteligência começa aqui.", "Uma plataforma aberta para aprender, criar e resolver.")
        card("NEXORA SUPER IA", "Núcleo de inteligência em preparação. Esta versão entrega a fundação local.")
        card("Laboratório de algoritmos", "Pesquisar, projetar, implementar, comparar e testar algoritmos.")
        card("Segurança primeiro", "Sem acesso à rede ou aos dados privados nesta versão.")
    }

    private fun showTools() {
        if (!permissions.isAllowed(PermissionManager.Action.VIEW_TOOLS)) return
        base("Central de ferramentas", "Módulos previstos para expansão gradual.")
        card("System Analyzer", "Análise autorizada e inicialmente somente leitura. Em desenvolvimento.")
        card("Equipe de agentes locais", "${agentRegistry.list().size} papéis determinísticos registrados: pesquisa, arquitetura, desenvolvimento, QA, segurança, documentação e coordenação. Foundation 0.1.0 não executa LLMs nem acessa a rede.")
        card("Repair Engine", "Reparos controlados, com confirmação e possibilidade de reversão. Planejado.")
        card("NEXUS Studio", "Criação e testes de aplicativos e ferramentas. Planejado.")
        card("Integrações", "Conectores externos desativados nesta versão.")
    }

    private fun showAlgorithms() {
        base("Laboratório de algoritmos", "Demonstrações locais e determinísticas.")
        card("Merge sort", "Ordena [9, 3, 7, 1, 8, 2] usando divisão e conquista.") {
            if (permissions.isAllowed(PermissionManager.Action.RUN_LOCAL_ALGORITHM_DEMO)) {
                val result = AlgorithmWorkbench.mergeSort(intArrayOf(9, 3, 7, 1, 8, 2)).joinToString()
                status.text = "Resultado: $result"
                record("Merge sort executado: $result")
            }
        }
        card("Busca binária", "Procura o valor 7 em uma lista ordenada.") {
            if (permissions.isAllowed(PermissionManager.Action.RUN_LOCAL_ALGORITHM_DEMO)) {
                val index = AlgorithmWorkbench.binarySearch(intArrayOf(1, 3, 5, 7, 9), 7)
                status.text = "Valor encontrado no índice $index"
                record("Busca binária executada: índice $index")
            }
        }
        card("Próxima evolução", "Análise de complexidade, gerador de casos, testes de propriedades e comparação de desempenho.")
    }

    private fun showKnowledge() {
        if (!permissions.isAllowed(PermissionManager.Action.VIEW_KNOWLEDGE)) return
        base("Conhecimento", "Aprender, pesquisar e organizar conhecimento técnico.")
        card("NEXORA Academy", "Trilhas de IA, ciência da computação, algoritmos e engenharia de software.")
        card("Base de conhecimento", "Fontes, notas técnicas e experimentos serão versionados.")
        card("Privacidade", "A Foundation não envia conversas nem dados para servidores.")
    }
}
