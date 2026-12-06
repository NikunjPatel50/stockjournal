import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Ellipsis, type LucideIcon } from "lucide-react-native";
import Reanimated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme-context";

export type RowMenuAction = {
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  onPress: () => void;
};

type MenuPayload = {
  title: string;
  actions: RowMenuAction[];
  anchor: { x: number; y: number; w: number; h: number };
};

const RowMenuContext = createContext<{
  open: (payload: MenuPayload) => void;
} | null>(null);

const MENU_WIDTH = 212;

export function RowMenuProvider({ children }: { children: ReactNode }) {
  const [payload, setPayload] = useState<MenuPayload | null>(null);
  const pending = useRef<(() => void) | undefined>(undefined);
  const progress = useSharedValue(0);

  const open = useCallback((next: MenuPayload) => {
    progress.value = 0;
    pending.current = undefined;
    setPayload(next);
  }, [progress]);

  const hide = useCallback(() => {
    setPayload(null);
    const next = pending.current;
    pending.current = undefined;
    next?.();
  }, []);

  const close = useCallback(
    (next?: () => void) => {
      pending.current = next;
      progress.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) }, (done) => {
        if (done) runOnJS(hide)();
      });
    },
    [hide, progress]
  );

  useEffect(() => {
    if (!payload) {
      progress.value = 0;
      return;
    }
    progress.value = withSpring(1, { damping: 18, stiffness: 260, mass: 0.55 });
  }, [payload, progress]);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <RowMenuContext.Provider value={value}>
      <View style={{ flex: 1 }}>{children}</View>
      {payload ? (
        <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => close()}>
          <RowMenuOverlay payload={payload} progress={progress} onClose={close} />
        </Modal>
      ) : null}
    </RowMenuContext.Provider>
  );
}

function RowMenuOverlay({
  payload,
  progress,
  onClose,
}: {
  payload: MenuPayload;
  progress: ReturnType<typeof useSharedValue<number>>;
  onClose: (next?: () => void) => void;
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const panel = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [-8, 0], Extrapolation.CLAMP) },
      { scale: interpolate(progress.value, [0, 1], [0.96, 1], Extrapolation.CLAMP) },
    ],
  }));

  const [panelHeight, setPanelHeight] = useState(0);
  const estimated = panelHeight || 52 + payload.actions.length * 46 + 36;
  const gutter = 8;
  const left = Math.min(Math.max(12, payload.anchor.x + payload.anchor.w - MENU_WIDTH), windowWidth - MENU_WIDTH - 12);
  const below = payload.anchor.y + payload.anchor.h + gutter;
  const above = payload.anchor.y - estimated - gutter;
  const top =
    below + estimated > windowHeight - insets.bottom - gutter
      ? Math.max(insets.top + gutter, above)
      : below;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => onClose()}>
        <Reanimated.View pointerEvents="none" style={[styles.backdrop, backdrop]} />
      </Pressable>
      <Reanimated.View
        collapsable={false}
        onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
        style={[
          styles.panel,
          panel,
          {
            top,
            left,
            width: MENU_WIDTH,
            backgroundColor: isDark ? "#12151a" : colors.surface,
            borderColor: colors.border,
            shadowColor: "#000",
            shadowOpacity: isDark ? 0.45 : 0.16,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 10 },
            elevation: 12,
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.muted }]}>{payload.title}</Text>
        {payload.actions.map((action, index) => {
          const tint = action.danger ? colors.loss : colors.foreground;
          const hover = action.danger ? (isDark ? "rgba(243,99,98,0.18)" : "rgba(214,59,67,0.12)") : colors.glow;
          return (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              onPress={() => onClose(action.onPress)}
              android_ripple={{ color: hover }}
              style={({ pressed }) => [
                styles.option,
                index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                pressed && { backgroundColor: hover },
              ]}
            >
              <action.icon color={tint} size={16} strokeWidth={1.75} />
              <Text style={[styles.optionLabel, { color: tint }]}>{action.label}</Text>
            </Pressable>
          );
        })}
      </Reanimated.View>
    </View>
  );
}

export function RowMenu({ title, actions }: { title: string; actions: RowMenuAction[] }) {
  const { colors } = useTheme();
  const ctx = useContext(RowMenuContext);
  const triggerRef = useRef<View>(null);

  function open() {
    const node = triggerRef.current;
    if (!node) return;
    const publish = () => {
      node.measureInWindow((x, y, w, h) => {
        if (w <= 0 || h <= 0) return;
        ctx?.open({ title, actions, anchor: { x, y, w, h } });
      });
    };
    requestAnimationFrame(publish);
  }

  return (
    <View ref={triggerRef} collapsable={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Actions for ${title}`}
        onPress={open}
        hitSlop={6}
        style={[styles.button, { borderColor: colors.border }]}
      >
        <Ellipsis color={colors.foreground} size={16} strokeWidth={1.75} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(8, 10, 14, 0.55)",
  },
  panel: {
    position: "absolute",
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  title: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  option: {
    minHeight: 46,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  optionLabel: { fontSize: 16, fontWeight: "600" },
});
