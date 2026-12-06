import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type KeyboardEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";

const REVEAL_MARGIN = 32;

/** Bottom sheet that stays above the software keyboard and keeps the focused field visible. */
export function KeyboardSheet({
  visible,
  onClose,
  children,
  sheetStyle,
  contentStyle,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  sheetStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const rootRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const offset = useRef(0);
  const [rootHeight, setRootHeight] = useState(0);
  const [lift, setLift] = useState(0);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput?.() as unknown as View | null;
    const scroll = scrollRef.current as unknown as View | null;
    if (!input || !scroll) return;
    input.measureInWindow((_x, inputY, _w, inputHeight) => {
      scroll.measureInWindow((_sx, scrollY, _sw, scrollHeight) => {
        const top = inputY - scrollY;
        const bottom = top + inputHeight;
        if (bottom > scrollHeight - REVEAL_MARGIN) {
          scrollRef.current?.scrollTo({ y: offset.current + bottom - scrollHeight + REVEAL_MARGIN * 2, animated: true });
        } else if (top < REVEAL_MARGIN) {
          scrollRef.current?.scrollTo({ y: Math.max(0, offset.current + top - REVEAL_MARGIN), animated: true });
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!visible) {
      setLift(0);
      return;
    }
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = (event: KeyboardEvent) => {
      const keyboardTop = event.endCoordinates.screenY;
      const keyboardHeight = event.endCoordinates.height;
      const root = rootRef.current;
      if (!root) {
        setLift(keyboardHeight);
        return;
      }
      root.measureInWindow((_x, y, _w, height) => {
        const overlap = y + height - keyboardTop;
        setLift(Math.max(0, Math.min(keyboardHeight, overlap > 0 ? overlap : 0)));
        setTimeout(reveal, Platform.OS === "ios" ? 280 : 120);
      });
    };
    const show = Keyboard.addListener(showEvent, onShow);
    const frame = Platform.OS === "android" ? Keyboard.addListener("keyboardDidChangeFrame", onShow) : null;
    const hide = Keyboard.addListener(hideEvent, () => setLift(0));
    return () => {
      show.remove();
      frame?.remove();
      hide.remove();
    };
  }, [reveal, visible]);

  const maxHeight = rootHeight ? Math.max(240, rootHeight - lift - insets.top - 16) : "90%";

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <View
        ref={rootRef}
        style={[styles.root, { paddingBottom: lift }]}
        onLayout={(event) => setRootHeight(event.nativeEvent.layout.height)}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, sheetStyle, { maxHeight }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            hitSlop={10}
            style={({ pressed }) => [
              styles.close,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              pressed && { opacity: 0.6 },
            ]}
          >
            <X color={colors.foreground} size={16} strokeWidth={2.25} />
          </Pressable>
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator
            scrollEventThrottle={16}
            onScroll={(event) => {
              offset.current = event.nativeEvent.contentOffset.y;
            }}
            contentContainerStyle={{ paddingBottom: lift ? 24 : Math.max(insets.bottom, 20) + 12 }}
          >
            <View style={contentStyle} onTouchEnd={() => setTimeout(reveal, 160)}>
              {children}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { overflow: "hidden" },
  close: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
