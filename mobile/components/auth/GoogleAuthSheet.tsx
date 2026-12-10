import { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createSessionFromUrl,
  isAppAuthReturnUrl,
  setGoogleSignInHandler,
} from "@/lib/google-auth";
import { useTheme } from "@/lib/theme-context";

type Request = {
  url: string;
  finish: (result: { error?: string }) => void;
};

const BRAND_HOST = "swingtradinglog.com";

function supabaseHost() {
  try {
    return new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").host;
  } catch {
    return "";
  }
}

function pageScript(host: string) {
  const from = JSON.stringify(host);
  const to = JSON.stringify(BRAND_HOST);
  return `
(function() {
  var from = ${from};
  var to = ${to};
  function restyle() {
    if (!from || !document.body) return;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || node.nodeValue.trim() !== from) continue;
      var parent = node.parentElement;
      if (!parent || parent.dataset.stlBrand === "1" || parent.closest("input, textarea, [contenteditable]")) continue;
      parent.dataset.stlBrand = "1";
      parent.style.display = "flex";
      parent.style.flexDirection = "column";
      parent.style.alignItems = "center";
      parent.style.gap = "2px";
      parent.innerHTML = '<span style="color:inherit">' + to + '</span><span style="font-size:12px;opacity:.62;font-weight:400">' + from + '</span>';
    }
  }
  setTimeout(restyle, 250);
  setTimeout(restyle, 900);

  function remember(el) {
    if (!el || (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA")) return;
    window.__stlLastInput = el;
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: "focus",
        value: el.value || "",
        inputType: el.type || "text"
      }));
    }
  }
  document.addEventListener("focusin", function(event) { remember(event.target); }, true);

  window.__stlSetValue = function(value) {
    var el = window.__stlLastInput;
    if (!el || !el.isConnected) {
      el = document.querySelector('input[type="email"], input[name="identifier"], input[type="password"], input[type="text"], input[type="tel"]');
      window.__stlLastInput = el;
    }
    if (!el) return;
    var proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    var desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  window.__stlSubmit = function() {
    var button = document.querySelector("#identifierNext button, #passwordNext button, button[type='submit']");
    if (button) button.click();
  };
})();
true;
`;
}

export function GoogleAuthSheet() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const webRef = useRef<WebView>(null);
  const draftRef = useRef("");
  const finishingRef = useRef(false);
  const [request, setRequest] = useState<Request | null>(null);
  const [draft, setDraft] = useState("");
  const [secure, setSecure] = useState(false);
  const authHost = useMemo(() => supabaseHost(), []);
  const injected = useMemo(() => pageScript(authHost), [authHost]);

  useEffect(() => {
    setGoogleSignInHandler(setRequest);
    return () => setGoogleSignInHandler(null);
  }, []);

  useEffect(() => {
    if (!request) return;
    finishingRef.current = false;
    setDraft("");
    draftRef.current = "";
    setSecure(false);
  }, [request]);

  function close(result: { error?: string }) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    request?.finish(result);
    setRequest(null);
    finishingRef.current = false;
  }

  function finishFromReturnUrl(url: string) {
    if (!url || finishingRef.current || !isAppAuthReturnUrl(url)) return;
    void createSessionFromUrl(url).then(close);
  }

  function pushDraft(text: string) {
    draftRef.current = text;
    setDraft(text);
    const payload = JSON.stringify(text);
    webRef.current?.injectJavaScript(`window.__stlSetValue && window.__stlSetValue(${payload}); true;`);
  }

  return (
    <Modal visible={request != null} animationType="slide" presentationStyle="fullScreen">
      <KeyboardAvoidingView
        style={[styles.sheet, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.bar,
            { paddingTop: insets.top, backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Pressable onPress={() => close({ error: "Google sign-in was cancelled." })} hitSlop={12}>
            <Text style={[styles.cancel, { color: colors.primary }]}>Cancel</Text>
          </Pressable>
          <View style={styles.identity}>
            <Text style={[styles.title, { color: colors.foreground }]}>{BRAND_HOST}</Text>
            {authHost ? (
              <Text numberOfLines={1} style={[styles.subtitle, { color: colors.muted }]}>
                {authHost}
              </Text>
            ) : null}
          </View>
          <View style={styles.cancel} />
        </View>
        {request ? (
          <WebView
            ref={webRef}
            source={{ uri: request.url }}
            style={styles.web}
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            setSupportMultipleWindows={false}
            hideKeyboardAccessoryView={false}
            keyboardDisplayRequiresUserAction={false}
            autoManageStatusBarEnabled={false}
            injectedJavaScript={injected}
            onLoadEnd={() => {
              webRef.current?.injectJavaScript(injected);
            }}
            onMessage={(event) => {
              try {
                const message = JSON.parse(event.nativeEvent.data) as {
                  type?: string;
                  value?: string;
                  inputType?: string;
                };
                if (message.type !== "focus") return;
                setSecure(message.inputType === "password");
                if ((message.value || "") !== draftRef.current) {
                  draftRef.current = message.value || "";
                  setDraft(message.value || "");
                }
              } catch {
                // Ignore page messages that are not the keyboard bridge.
              }
            }}
            onNavigationStateChange={(navState) => {
              finishFromReturnUrl(navState.url);
            }}
            onShouldStartLoadWithRequest={(event) => {
              if (isAppAuthReturnUrl(event.url)) {
                finishFromReturnUrl(event.url);
                return false;
              }
              return true;
            }}
          />
        ) : null}
        {request ? (
          <View
            style={[
              styles.keyboard,
              {
                paddingBottom: Math.max(insets.bottom, 12),
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.keyboardHint, { color: colors.muted }]}>
              Type here if the Google box does not accept the keyboard.
            </Text>
            <TextInput
              value={draft}
              onChangeText={pushDraft}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              passwordRules=""
              secureTextEntry={secure}
              placeholder={secure ? "Password" : "Email or phone"}
              placeholderTextColor={colors.muted}
              returnKeyType="next"
              onSubmitEditing={() => {
                webRef.current?.injectJavaScript("window.__stlSubmit && window.__stlSubmit(); true;");
              }}
              style={[
                styles.keyboardInput,
                { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  bar: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cancel: { minWidth: 64, fontSize: 16, fontWeight: "600" },
  identity: { flex: 1, alignItems: "center", paddingHorizontal: 8 },
  title: { fontSize: 15, fontWeight: "700", letterSpacing: -0.2 },
  subtitle: { fontSize: 11, marginTop: 1 },
  web: { flex: 1 },
  keyboard: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  keyboardHint: { fontSize: 12, fontWeight: "600" },
  keyboardInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
});
