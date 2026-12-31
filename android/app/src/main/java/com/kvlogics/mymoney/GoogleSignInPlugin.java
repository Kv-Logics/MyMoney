package com.kvlogics.mymoney;

import android.os.CancellationSignal;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Google blocks its web sign-in page inside apps, so this opens Android's own account picker. */
@CapacitorPlugin(name = "GoogleSignIn")
public class GoogleSignInPlugin extends Plugin {
    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = call.getString("clientId", "");
        if (clientId == null || clientId.isEmpty()) {
            call.reject("Google sign-in is not set up.", "NOT_CONFIGURED");
            return;
        }
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).build())
            .build();

        CredentialManager.create(getContext()).getCredentialAsync(
            getActivity(), request, new CancellationSignal(), ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    Credential credential = response.getCredential();
                    if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        call.reject("Google sign-in returned something unexpected.", "FAILED");
                        return;
                    }
                    JSObject result = new JSObject();
                    result.put("credential", GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken());
                    call.resolve(result);
                }

                @Override
                public void onError(@NonNull GetCredentialException error) {
                    // The type names the cause, e.g. no Google account or an unregistered app
                    Log.w("GoogleSignIn", error.getType() + ": " + error.getMessage());
                    boolean isCancelled = error instanceof GetCredentialCancellationException;
                    call.reject(String.valueOf(error.getMessage()), isCancelled ? "CANCELLED" : "FAILED");
                }
            });
    }
}
