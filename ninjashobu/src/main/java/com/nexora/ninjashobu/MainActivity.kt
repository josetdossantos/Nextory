package com.nexora.ninjashobu

import android.app.Activity
import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var game: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        game = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(11, 17, 28))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = false
            settings.allowFileAccessFromFileURLs = false
            settings.allowUniversalAccessFromFileURLs = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    return !(uri.scheme == "file" && uri.toString().startsWith("file:///android_asset/"))
                }
            }
            loadUrl("file:///android_asset/index.html")
        }
        setContentView(game)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (::game.isInitialized && game.canGoBack()) game.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::game.isInitialized) {
            game.loadUrl("about:blank")
            game.stopLoading()
            game.removeAllViews()
            game.destroy()
        }
        super.onDestroy()
    }
}
