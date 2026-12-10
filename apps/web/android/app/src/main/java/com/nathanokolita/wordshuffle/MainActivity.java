package com.nathanokolita.wordshuffle;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge.getWebView().canGoBack()) {
                    bridge.getWebView().goBack();
                    return;
                }

                bridge.getWebView().evaluateJavascript(
                    "(() => { const home = location.pathname === '/' || location.pathname === '/index.html'; if (!home) { location.replace('/'); } return home; })()",
                    isHome -> {
                        if ("true".equals(isHome)) finish();
                    }
                );
            }
        });
    }
}
