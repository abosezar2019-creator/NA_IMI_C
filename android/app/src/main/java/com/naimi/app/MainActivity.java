package com.naimi.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;

/**
 * يعرض تطبيق NA_IMI. الصفحة بتجي من الموقع لتضل محدّثة، وإذا ما في إنترنت
 * بتنفتح آخر نسخة محفوظة، وإذا ما في محفوظ بتنفتح النسخة الموجودة داخل الـ APK.
 */
public class MainActivity extends Activity {
    private static final String HOST = "abosezar2019-creator.github.io";
    private static final String PATH = "/NA_IMI_C/";
    private static final String HOME = "https://" + HOST + PATH;
    private static final int MIC = 1;

    private WebView web;
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String pendingLang;
    private int pendingId;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        // الحفظ بدون إنترنت شغل الكود هون، فما منحتاج service worker داخل التطبيق
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) {
                return notFound();
            }
        });
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(), "NaimiNative");

        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int ok = tts.setLanguage(new Locale("ar"));
            ttsReady = ok >= TextToSpeech.LANG_AVAILABLE;
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { js("spoken(" + id + ")"); }
            @Override public void onError(String id) { js("spoken(" + id + ")"); }
        });

        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME + "#home");
    }

    /* ---------- الصفحات ---------- */
    private static boolean ours(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith(PATH);
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (ours(r.getUrl())) return false;
            try { // أي رابط خارجي بينفتح بالمتصفح، مو جوا التطبيق
                startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            } catch (Exception ignored) { }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!ours(u) || !"GET".equals(r.getMethod())) return null;
            String name = u.getPath().substring(PATH.length());
            if (name.isEmpty()) name = "index.html";
            if (name.contains("..")) return notFound();
            if (name.equals("sw.js")) return notFound();
            byte[] body = load(name);
            if (body == null) return notFound();
            if (name.equals("index.html")) body = withBridge(body);
            Map<String, String> h = Collections.singletonMap("Cache-Control", "no-store");
            return new WebResourceResponse(mime(name), "utf-8", 200, "OK", h, new ByteArrayInputStream(body));
        }
    }

    private static String mime(String n) {
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".webmanifest")) return "application/manifest+json";
        if (n.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    /** الموقع أولاً، بعدها آخر نسخة محفوظة، بعدها النسخة داخل الـ APK. */
    private byte[] load(String name) {
        File saved = new File(getFilesDir(), "site/" + name);
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(HOME + name).openConnection();
            c.setConnectTimeout(4000);
            c.setReadTimeout(8000);
            c.setRequestProperty("Cache-Control", "no-cache");
            if (c.getResponseCode() == 200 && HOST.equals(c.getURL().getHost())) {
                byte[] b;
                try (InputStream in = c.getInputStream()) { b = read(in); }
                boolean good = !name.equals("index.html")
                        || new String(b, StandardCharsets.UTF_8).contains("<title>NA_IMI</title>");
                if (good) {
                    save(saved, b);
                    return b;
                }
            }
        } catch (IOException ignored) {
        } finally {
            if (c != null) c.disconnect();
        }
        try (InputStream in = new FileInputStream(saved)) { return read(in); } catch (IOException ignored) { }
        try (InputStream in = getAssets().open("site/" + name)) { return read(in); } catch (IOException ignored) { }
        return null;
    }

    private static synchronized void save(File f, byte[] b) {
        File dir = f.getParentFile(), tmp = new File(f.getPath() + ".tmp");
        if (dir == null || (!dir.isDirectory() && !dir.mkdirs())) return;
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(b);
        } catch (IOException e) {
            return;
        }
        if (!tmp.renameTo(f)) tmp.delete();
    }

    private static byte[] read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private byte[] withBridge(byte[] html) {
        try (InputStream in = getAssets().open("bridge.js")) {
            String js = new String(read(in), StandardCharsets.UTF_8);
            return new String(html, StandardCharsets.UTF_8)
                    .replaceFirst("<head>", java.util.regex.Matcher.quoteReplacement("<head><script>" + js + "</script>"))
                    .getBytes(StandardCharsets.UTF_8);
        } catch (IOException e) {
            return html;
        }
    }

    /* ---------- المايك والصوت ---------- */
    private void js(String call) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__naimi&&__naimi." + call, null); });
    }

    private class Bridge {
        @JavascriptInterface
        public void listen(String lang, int id) {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    startListening(lang, id);
                } else {
                    pendingLang = lang;
                    pendingId = id;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                }
            });
        }

        @JavascriptInterface
        public void stopListening() { runOnUiThread(MainActivity.this::stopRecognizer); }

        @JavascriptInterface
        public void speak(String text, int id) {
            runOnUiThread(() -> {
                String t = text.length() > 3900 ? text.substring(0, 3900) : text;
                // إذا ما في صوت عربي على الجهاز، المكالمة بتكمل كتابة
                if (!ttsReady || tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(id)) != TextToSpeech.SUCCESS)
                    js("spoken(" + id + ")");
            });
        }

        @JavascriptInterface
        public void stopSpeaking() { runOnUiThread(() -> { if (tts != null) tts.stop(); }); }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != MIC || pendingLang == null) return;
        String lang = pendingLang;
        pendingLang = null;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) startListening(lang, pendingId);
        else js("end(" + pendingId + ",'not-allowed')");
    }

    private void stopRecognizer() {
        pendingLang = null;
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
    }

    private void startListening(String lang, int id) {
        stopRecognizer();
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            js("end(" + id + ",'service-not-allowed')");
            return;
        }
        SpeechRecognizer me = recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        me.setRecognitionListener(new RecognitionListener() {
            private void send(Bundle b) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (me == recognizer && l != null && !l.isEmpty() && !l.get(0).isEmpty())
                    js("text(" + id + "," + JSONObject.quote(l.get(0)) + ")");
            }
            @Override public void onPartialResults(Bundle b) { send(b); }
            @Override public void onResults(Bundle b) {
                if (me != recognizer) return;
                send(b);
                stopRecognizer();
                js("end(" + id + ",'')");
            }
            @Override public void onError(int e) {
                if (me != recognizer) return;
                stopRecognizer();
                // 12 و13: اللهجة السورية مو متوفرة على الجهاز، فمنجرب العربية العامة
                if ((e == 12 || e == 13) && !"ar".equals(lang)) {
                    startListening("ar", id);
                    return;
                }
                js("end(" + id + ",'" + (e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                        : e == 12 || e == 13 ? "service-not-allowed" : "no-speech") + "')");
            }
            @Override public void onReadyForSpeech(Bundle b) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int t, Bundle b) { }
        });
        me.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
    }

    /* ---------- دورة الحياة ---------- */
    @Override
    public void onBackPressed() {
        // زر الرجوع: بيسكّر المكالمة أو النافذة المفتوحة، بعدها بيرجع صفحة، بعدها بيطلع
        web.evaluateJavascript("(()=>{if(!document.querySelector('#call.on,#sheet.on'))return 0;"
                + "dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return 1})()", r -> {
            if ("1".equals(r)) return;
            if (web != null && web.canGoBack()) web.goBack();
            else finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onStop() {
        super.onStop();
        stopRecognizer();
        if (tts != null) tts.stop();
    }

    @Override
    protected void onDestroy() {
        stopRecognizer();
        if (tts != null) tts.shutdown();
        WebView w = web;
        web = null;
        w.destroy();
        super.onDestroy();
    }
}
