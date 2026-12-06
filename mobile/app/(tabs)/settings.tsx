import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Pressable, Share, StyleSheet, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import {
  BadgeCheck,
  BarChart3,
  BookOpen,
  ChevronRight,
  Fingerprint,
  Globe,
  LayoutGrid,
  LineChart,
  LogOut,
  MessageSquare,
  Palette,
  ScanFace,
  Search,
  Share2,
  Shield,
  type LucideIcon,
} from "lucide-react-native";
import { TabScreen } from "@/components/screens/TabScreen";
import { SegmentedControl } from "@/components/ui/segmented";
import {
  authenticateWithBiometrics,
  biometricLabel,
  canUseBiometrics,
  disableBiometricLogin,
  enableBiometricLogin,
  getBiometricKind,
  isBiometricLoginEnabled,
  type BiometricKind,
} from "@/lib/biometric";
import { useAuth } from "@/lib/auth-context";
import { useInstrumentMode, type InstrumentMode } from "@/lib/instrument-mode";
import { useTheme } from "@/lib/theme-context";
import { cardLift, radii, spacing } from "@/lib/theme";
import type { ColorScheme } from "@/lib/theme";

const WEBSITE = "https://swingtradinglog.com";
const WEB = {
  desk: WEBSITE,
  journal: `${WEBSITE}/journal`,
  pnl: `${WEBSITE}/pnl`,
  analytics: `${WEBSITE}/analytics`,
  screener: `${WEBSITE}/screener`,
  privacy: `${WEBSITE}/privacy`,
  feedback: `${WEBSITE}/feedback`,
} as const;

function initials(email: string) {
  const name = email.split("@")[0] ?? "";
  const parts = name.split(/[._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "S") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "");
  return letters.slice(0, 2).toUpperCase();
}

export default function SettingsScreen() {
  const { signOut, user } = useAuth();
  const { colors, scheme, setScheme } = useTheme();
  const { mode, setMode } = useInstrumentMode();
  const email = user?.email ?? "Not signed in";
  const name =
    typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : email.split("@")[0];
  const provider = user?.app_metadata?.provider === "google" ? "Google" : "Email";
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricKind, setBiometricKind] = useState<BiometricKind>("none");

  const refreshBiometric = useCallback(async () => {
    const ready = await canUseBiometrics();
    const kind = ready ? await getBiometricKind() : "none";
    const enabled = ready ? await isBiometricLoginEnabled() : false;
    setBiometricAvailable(ready);
    setBiometricKind(kind);
    setBiometricEnabled(enabled);
  }, []);

  useEffect(() => {
    void refreshBiometric();
  }, [refreshBiometric]);

  function onSignOut() {
    Alert.alert("Sign out?", "You can sign back in anytime.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          void signOut().then(() => router.replace("/"));
        },
      },
    ]);
  }

  async function onBiometricToggle(next: boolean) {
    if (!next) {
      await disableBiometricLogin();
      setBiometricEnabled(false);
      return;
    }
    const label = biometricLabel(biometricKind);
    const auth = await authenticateWithBiometrics(`Turn on ${label} sign-in`);
    if ("cancelled" in auth) return;
    if ("error" in auth) {
      Alert.alert(`${label} failed`, auth.error);
      return;
    }
    if (!user?.email) return;
    const result = await enableBiometricLogin(user.email);
    if (result.error) {
      Alert.alert(`Could not turn on ${label}`, result.error);
      return;
    }
    setBiometricEnabled(true);
  }

  const BiometricIcon = biometricKind === "face" ? ScanFace : Fingerprint;

  return (
    <TabScreen title="Settings" subtitle="Account, preferences, and workspace.">
      <Card>
        <View style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>{initials(email)}</Text>
          </View>
          <View style={styles.profileBody}>
            <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>
              {name}
            </Text>
            <Text numberOfLines={1} style={[styles.email, { color: colors.muted }]}>
              {email}
            </Text>
            <View style={styles.badges}>
              <View style={[styles.badge, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <BadgeCheck color={colors.primary} size={12} strokeWidth={2} />
                <Text style={[styles.badgeText, { color: colors.foreground }]}>{provider}</Text>
              </View>
              <View style={[styles.badge, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.badgeText, { color: colors.foreground }]}>Synced with web</Text>
              </View>
            </View>
          </View>
        </View>
      </Card>

      <Section title="Preferences">
        <Card>
          <ControlRow
            icon={Palette}
            title="Appearance"
            detail="Theme for this device"
          >
            <SegmentedControl<ColorScheme>
              items={[
                { id: "dark", label: "Dark" },
                { id: "light", label: "Light" },
              ]}
              value={scheme}
              onChange={setScheme}
            />
          </ControlRow>
          <Divider />
          <ControlRow
            icon={LayoutGrid}
            title="Default desk"
            detail="Which book opens first"
          >
            <SegmentedControl<InstrumentMode>
              items={[
                { id: "stocks", label: "Stocks" },
                { id: "options", label: "Options" },
              ]}
              value={mode}
              onChange={setMode}
            />
          </ControlRow>
          {biometricAvailable ? (
            <>
              <Divider />
              <Row
                icon={BiometricIcon}
                title={`${biometricLabel(biometricKind)} unlock`}
                detail="Sign in without your password"
                trailing={
                  <Switch
                    value={biometricEnabled}
                    onValueChange={(next) => void onBiometricToggle(next)}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#ffffff"
                    ios_backgroundColor={colors.border}
                  />
                }
              />
            </>
          ) : null}
        </Card>
      </Section>

      <Section title="Workspace">
        <Card>
          <Row
            icon={Globe}
            title="Open web desk"
            detail="swingtradinglog.com"
            onPress={() => void Linking.openURL(WEB.desk)}
          />
          <Divider />
          <Row
            icon={BookOpen}
            title="Journal on web"
            detail="Full trade log and notes"
            onPress={() => void Linking.openURL(WEB.journal)}
          />
          <Divider />
          <Row
            icon={LineChart}
            title="P/L tracker on web"
            detail="Calendar, holidays, and day view"
            onPress={() => void Linking.openURL(WEB.pnl)}
          />
          <Divider />
          <Row
            icon={BarChart3}
            title="Analytics"
            detail="Win rate, streaks, and reports"
            onPress={() => void Linking.openURL(WEB.analytics)}
          />
          <Divider />
          <Row
            icon={Search}
            title="Screener"
            detail="Scan NSE names on the web desk"
            onPress={() => void Linking.openURL(WEB.screener)}
          />
        </Card>
      </Section>

      <Section title="Help">
        <Card>
          <Row
            icon={Share2}
            title="Share SwingTradingLog"
            detail="Send the web desk to a friend"
            onPress={() =>
              void Share.share({
                message: `SwingTradingLog — ${WEBSITE}`,
                url: WEBSITE,
                title: "SwingTradingLog",
              })
            }
          />
          <Divider />
          <Row
            icon={MessageSquare}
            title="Send feedback"
            detail="Request a feature or report a bug"
            onPress={() => void Linking.openURL(WEB.feedback)}
          />
          <Divider />
          <Row
            icon={Shield}
            title="Privacy policy"
            detail="How your journal is stored"
            onPress={() => void Linking.openURL(WEB.privacy)}
          />
        </Card>
      </Section>

      <Card>
        <Pressable
          accessibilityRole="button"
          onPress={onSignOut}
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
        >
          <LogOut color={colors.loss} size={17} strokeWidth={2} />
          <Text style={[styles.signOutLabel, { color: colors.loss }]}>Sign out</Text>
        </Pressable>
      </Card>

      <Text style={[styles.footnote, { color: colors.muted }]}>
        SwingTradingLog · v{version}
      </Text>
    </TabScreen>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.cardShadow, { backgroundColor: colors.surface }, cardLift(isDark)]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.muted }]}>{title}</Text>
      {children}
    </View>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.glow }]}>
      <Icon color={colors.primary} size={16} strokeWidth={2} />
    </View>
  );
}

function RowText({ title, detail }: { title: string; detail?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.rowText}>
      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      {detail ? (
        <Text numberOfLines={1} style={[styles.rowDetail, { color: colors.muted }]}>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

function Row({
  icon,
  title,
  detail,
  value,
  trailing,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  value?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <IconTile icon={icon} />
      <RowText title={title} detail={detail} />
      {value ? <Text style={[styles.rowValue, { color: colors.muted }]}>{value}</Text> : null}
      {trailing}
      {onPress ? <ChevronRight color={colors.muted} size={18} strokeWidth={1.75} /> : null}
    </>
  );

  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function ControlRow({
  icon,
  title,
  detail,
  children,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.controlRow}>
      <View style={styles.controlHead}>
        <IconTile icon={icon} />
        <RowText title={title} detail={detail} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  cardShadow: { borderRadius: radii.xl },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.xl,
    overflow: "hidden",
  },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "700", letterSpacing: 0.6 },
  profileBody: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, fontWeight: "700", letterSpacing: -0.3 },
  email: { fontSize: 13 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontWeight: "600" },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.4,
    paddingHorizontal: 4,
  },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowDetail: { fontSize: 12 },
  rowValue: { fontSize: 14, fontWeight: "500", fontVariant: ["tabular-nums"] },
  controlRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    gap: 12,
  },
  controlHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  signOut: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signOutLabel: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  footnote: {
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 0.3,
    paddingBottom: spacing.md,
  },
});