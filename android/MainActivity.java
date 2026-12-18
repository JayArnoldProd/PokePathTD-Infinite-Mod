package dev.local.pathinfinite;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://game.invalid/";
    private static final int IMPORT = 1, EXPORT = 2;
    private WebView game;
    private ValueCallback<Uri[]> upload;
    private String pendingSave;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        setContentView(game);
        game.setBackgroundColor(Color.BLACK);
        WebSettings s = game.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !req.getUrl().toString().equals(ORIGIN + "index.html");
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) &&
                    "path-td-league.jayarnold.chatgpt.site".equals(uri.getEncodedAuthority()) &&
                    "/api/league".equals(uri.getEncodedPath()) && !req.isForMainFrame() &&
                    ("GET".equals(req.getMethod()) || "POST".equals(req.getMethod()) || "OPTIONS".equals(req.getMethod()))) {
                    return null;
                }
                if (!uri.toString().startsWith(ORIGIN) || path == null || path.contains(".."))
                    return new WebResourceResponse("text/plain", null, null);
                String ext = path.substring(path.lastIndexOf('.') + 1);
                String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if (ext.equals("js")) type = "text/javascript";
                if (ext.equals("css")) type = "text/css";
                if (ext.equals("json")) type = "application/json";
                if (ext.equals("ttf")) type = "font/ttf";
                try {
                    InputStream data = getAssets().open(path.substring(1));
                    return new WebResourceResponse(type, "utf-8", data);
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", null, null);
                }
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (upload != null) upload.onReceiveValue(null);
                upload = callback;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain"), IMPORT);
                return true;
            }
            @Override public boolean onConsoleMessage(ConsoleMessage msg) {
                if (getPackageName().endsWith(".test"))
                    Log.i("InfiniteTest", msg.message() + " @" + msg.sourceId() + ":" + msg.lineNumber());
                return true;
            }
        });
        game.addJavascriptInterface(new Object() {
            @JavascriptInterface public void exportSave(String text) {
                runOnUiThread(() -> {
                    if (pendingSave != null) return;
                    pendingSave = text;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain")
                        .putExtra(Intent.EXTRA_TITLE, "PokePathSave.txt"), EXPORT);
                });
            }
        }, "Pocket");
        game.loadUrl(ORIGIN + "index.html");
    }

    @Override public void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == IMPORT && upload != null) {
            upload.onReceiveValue(uri == null ? null : new Uri[]{uri});
            upload = null;
        }
        if (code == EXPORT && pendingSave != null) {
            if (uri != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(pendingSave.getBytes(StandardCharsets.UTF_8));
                } catch (IOException e) {
                    Toast.makeText(this, "Save export failed", Toast.LENGTH_LONG).show();
                }
            }
            pendingSave = null;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        String key;
        switch (e.getKeyCode()) {
            case KeyEvent.KEYCODE_BUTTON_START: key = "Enter"; break;
            case KeyEvent.KEYCODE_BUTTON_R1: key = "Shift"; break;
            case KeyEvent.KEYCODE_BUTTON_L1: key = "x"; break;
            case KeyEvent.KEYCODE_BUTTON_B: key = "Escape"; break;
            default: return super.dispatchKeyEvent(e);
        }
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0)
            game.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null);
        return true;
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            WindowInsetsController controller = getWindow().getInsetsController();
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        }
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.dispatchEvent(new Event('pocketpause'))", null);
        game.onPause();
        game.pauseTimers();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.resumeTimers();
        game.onResume();
        game.evaluateJavascript("window.dispatchEvent(new Event('pocketresume'))", null);
    }
    @Override protected void onDestroy() { game.destroy(); super.onDestroy(); }
}
