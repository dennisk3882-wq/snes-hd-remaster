package de.sneshd.player;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.Locale;
import java.util.zip.*;

public final class Player extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView web;
    private volatile byte[] selected;
    private boolean picking;
    private String kind;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.setKeepScreenOn(true);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return !r.getUrl().toString().equals(ORIGIN+"LICENSE.txt");
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                String url=r.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name=url.substring(ORIGIN.length());
                    if (name.equals("selection")) {
                        byte[] bytes=selected;
                        selected=null;
                        if(bytes!=null) return new WebResourceResponse("application/octet-stream",null,new ByteArrayInputStream(bytes));
                    }
                    if(name.matches("[a-zA-Z0-9]+\\.(html|js|css|wasm|png|txt)")) {
                        String mime=name.endsWith(".js")?"application/javascript":
                            name.endsWith(".wasm")?"application/wasm":name.endsWith(".css")?"text/css":
                            name.endsWith(".png")?"image/png":name.endsWith(".txt")?"text/plain":"text/html";
                        try { return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,getAssets().open(name)); }
                        catch(IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<android.net.Uri[]> cb, FileChooserParams params) {
                cb.onReceiveValue(null);
                if (picking) return true;
                picking=true;
                kind=java.util.Arrays.asList(params.getAcceptTypes()).contains("image/png")?"texture":"rom";
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(kind.equals("texture")?"image/png":"*/*");
                startActivityForResult(intent,1);
                return true;
            }
        });
        web.loadUrl(ORIGIN+"index.html");
    }
    static byte[] read(InputStream source, boolean texture) throws IOException {
        BufferedInputStream in=new BufferedInputStream(source);
        in.mark(4);
        boolean zip=in.read()==80 && in.read()==75;
        in.reset();
        InputStream data=in;
        if(zip && !texture) {
            ZipInputStream z=new ZipInputStream(in);
            ZipEntry entry=z.getNextEntry();
            if(entry==null || !entry.getName().toLowerCase(Locale.ROOT).matches(".*\\.(sfc|smc)"))
                throw new IOException("ZIP muss mit einer SFC- oder SMC-Datei beginnen");
            data=z;
        }
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] buf=new byte[16384];
        for(int n;(n=data.read(buf))!=-1;) {
            if(out.size()+n>(texture?1048576:16777728)) throw new IOException("Datei zu groß");
            out.write(buf,0,n);
        }
        if(out.size()==0) throw new IOException("Datei leer");
        return out.toByteArray();
    }
    @Override protected void onActivityResult(int request,int result,Intent intent) {
        super.onActivityResult(request,result,intent);
        if(result!=RESULT_OK || intent==null || intent.getData()==null){ picking=false; return; }
        new Thread(() -> {
            try(InputStream in=getContentResolver().openInputStream(intent.getData())) {
                selected=read(in,kind.equals("texture"));
                runOnUiThread(()->{
                    picking=false;
                    if(!isDestroyed()) web.evaluateJavascript("importSelection('"+kind+"')",null);
                });
            } catch(Exception e) {
                runOnUiThread(()->{
                    picking=false;
                    Toast.makeText(this,"Datei konnte nicht geladen werden: "+e.getMessage(),Toast.LENGTH_LONG).show();
                });
            }
        }).start();
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if(focus) getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    @Override protected void onPause() {
        web.evaluateJavascript("window.pauseGame?.()",null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume(){ super.onResume(); web.onResume(); }
    @Override protected void onDestroy(){ web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed(){ if(web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
