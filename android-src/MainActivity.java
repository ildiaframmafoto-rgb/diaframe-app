package it.ildiaframma.diaframe;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.InputStream;
import java.util.Scanner;

// Mostra solo Diaframe, senza l'interfaccia di Claude intorno.
public class MainActivity extends BridgeActivity {
    private String soloApp = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try (InputStream in = getAssets().open("solo-app.js"); Scanner sc = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
            soloApp = sc.hasNext() ? sc.next() : "";
        } catch (Exception e) {
            soloApp = "";
        }
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith("https://claude.ai/") && !soloApp.isEmpty()) {
                    view.evaluateJavascript(soloApp, null);
                }
            }
        });
    }
}
