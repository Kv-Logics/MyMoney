package com.kvlogics.mymoney;

import android.view.View;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Android centres its opening logo on the whole window; the page starts below the status bar. */
@CapacitorPlugin(name = "OpeningScreen")
public class OpeningScreenPlugin extends Plugin {
    @PluginMethod
    public void logoOffset(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View page = getBridge().getWebView();
            View window = getActivity().getWindow().getDecorView();
            int[] at = new int[2];
            page.getLocationInWindow(at);
            float pageCentre = at[1] + page.getHeight() / 2f;
            float density = getContext().getResources().getDisplayMetrics().density;
            call.resolve(new JSObject().put("y", (double) ((window.getHeight() / 2f - pageCentre) / density)));
        });
    }
}
