import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/ui";
import { Colors } from "@/constants/colors";
import { findProfilePhoto, isBase64ImageValue } from "@/store/profileStore";
import { Agent } from "@/types";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

type FieldDef = {
  label: string;
  icon: IoniconName;
  keys: string[];
  action?: "call" | "email";
};

type Section = {
  title: string;
  fields: FieldDef[];
};

const NAME_KEYS = [
  "name",
  "fullname",
  "agentname",
  "displayname",
  "employeename",
];
const POSITION_KEYS = [
  "position",
  "jobtitle",
  "title",
  "designation",
  "role",
  "usertype",
];
const STATUS_KEYS = ["status", "accountstatus", "active", "isactive"];

const SECTIONS: Section[] = [
  {
    title: "Contact",
    fields: [
      {
        label: "Phone",
        icon: "call-outline",
        keys: [
          "phone",
          "phoneno",
          "phonenumber",
          "mobile",
          "mobileno",
          "telephone",
          "contact",
        ],
        action: "call",
      },
      {
        label: "Email",
        icon: "mail-outline",
        keys: ["email", "emailaddress", "mail"],
        action: "email",
      },
      {
        label: "Address",
        icon: "location-outline",
        keys: ["address", "physicaladdress", "residence"],
      },
    ],
  },
  {
    title: "Work",
    fields: [
      { label: "Position", icon: "briefcase-outline", keys: POSITION_KEYS },
      {
        label: "Department",
        icon: "business-outline",
        keys: ["department", "dept"],
      },
      {
        label: "Branch",
        icon: "git-branch-outline",
        keys: ["branch", "branchname", "branchcode", "office"],
      },
      {
        label: "Location",
        icon: "location-outline",
        keys: ["locationname", "location", "agentlocation", "region", "area", "territory"],
      },
      {
        label: "Supervisor",
        icon: "people-outline",
        keys: ["supervisor", "manager", "reportsto"],
      },
    ],
  },
  {
    title: "Account",
    fields: [
      {
        label: "Agent ID",
        icon: "id-card-outline",
        keys: [
          "id",
          "userid",
          "agentid",
          "agentno",
          "employeeno",
          "staffno",
          "no",
        ],
      },
      {
        label: "Username",
        icon: "at-outline",
        keys: ["username", "user", "login"],
      },
      {
        label: "National ID",
        icon: "finger-print-outline",
        keys: ["nin", "nationalid", "idno", "idnumber"],
      },
      {
        label: "Date Joined",
        icon: "calendar-outline",
        keys: [
          "datejoined",
          "joindate",
          "createdat",
          "datecreated",
          "startdate",
        ],
      },
    ],
  },
];

const SENSITIVE = ["password", "pin", "token", "secret", "otp"];

const normalizeKey = (key: string) =>
  key.toLowerCase().replace(/[^a-z0-9]/g, "");

const isBase64Image = isBase64ImageValue;

const hasValue = (value: unknown) =>
  value !== null &&
  value !== undefined &&
  typeof value !== "object" &&
  String(value).trim() !== "";

const prettifyLabel = (key: string) =>
  key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

function findField(
  data: Record<string, any>,
  keys: string[],
): { key: string; value: string } | null {
  const wanted = keys.map(normalizeKey);
  for (const [key, value] of Object.entries(data)) {
    if (
      wanted.includes(normalizeKey(key)) &&
      hasValue(value) &&
      !isBase64Image(String(value))
    ) {
      return { key, value: String(value).trim() };
    }
  }
  return null;
}

type ProfileViewProps = {
  agent: Agent | null | undefined;
  profileData: Record<string, any> | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Heading shown at the top of the banner. */
  title?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Rendered below the profile sections (e.g. sign out, app version). */
  children?: React.ReactNode;
};

export function ProfileView({
  agent,
  profileData,
  isLoading,
  error,
  onRetry,
  title = 'Profile',
  refreshing = false,
  onRefresh,
  children,
}: ProfileViewProps) {
  const insets = useSafeAreaInsets();

  const view = useMemo(() => {
    const data: Record<string, any> = {
      ...(agent ? { id: agent.id, username: agent.username } : {}),
      ...(profileData ?? {}),
    };
    const usedKeys = new Set<string>();
    const take = (keys: string[]) => {
      const found = findField(data, keys);
      if (found) usedKeys.add(found.key);
      return found?.value ?? null;
    };

    const name = take(NAME_KEYS) || agent?.name || "Agent";
    const position = findField(data, POSITION_KEYS)?.value ?? null;
    const status = take(STATUS_KEYS);
    const photo = findProfilePhoto(data);

    const sections = SECTIONS.map((section) => ({
      title: section.title,
      rows: section.fields
        .map((field) => {
          const value = take(field.keys);
          return value ? { ...field, value } : null;
        })
        .filter((row): row is FieldDef & { value: string } => row !== null),
    })).filter((section) => section.rows.length > 0);

    const extras = Object.entries(data)
      .filter(([key, value]) => {
        if (usedKeys.has(key) || !hasValue(value)) return false;
        const norm = normalizeKey(key);
        if (SENSITIVE.some((s) => norm.includes(s))) return false;
        if (isBase64Image(String(value))) return false;
        return true;
      })
      .map(([key, value]) => ({
        label: prettifyLabel(key),
        value: String(value).trim(),
      }));

    return { name, position, status, photo, sections, extras };
  }, [agent, profileData]);

  const statusIsActive = view.status
    ? ["active", "1", "true", "yes", "enabled"].includes(
        view.status.toLowerCase(),
      )
    : true;
  const statusLabel = view.status
    ? ["1", "true", "yes"].includes(view.status.toLowerCase())
      ? "Active"
      : ["0", "false", "no"].includes(view.status.toLowerCase())
        ? "Inactive"
        : prettifyLabel(view.status)
    : "Active";

  const handleAction = (action: FieldDef["action"], value: string) => {
    if (action === "call")
      Linking.openURL(`tel:${value.replace(/\s/g, "")}`).catch(() => {});
    if (action === "email") Linking.openURL(`mailto:${value}`).catch(() => {});
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.textInverse}
              colors={[Colors.primary]}
              progressBackgroundColor={Colors.surface}
            />
          ) : undefined
        }
      >
        {/* Header */}
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={styles.heroBar}>
            <Text style={styles.heroTitle}>{title}</Text>
          </View>

          <View style={styles.avatarRing}>
            <Avatar
              name={view.name}
              photo={view.photo}
              size={AVATAR_SIZE}
              backgroundColor={Colors.surface}
            />
          </View>

          <Text style={styles.heroName} numberOfLines={2}>
            {view.name}
          </Text>
          {view.position ? (
            <Text style={styles.heroSubtitle}>{view.position}</Text>
          ) : null}

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.statusBadge,
                !statusIsActive && styles.statusBadgeInactive,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: statusIsActive
                      ? Colors.success
                      : Colors.warning,
                  },
                ]}
              />
              <Text style={styles.statusText}>{statusLabel}</Text>
            </View>
            {agent?.username ? (
              <View style={styles.handleBadge}>
                <Text style={styles.handleText}>@{agent.username}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Body */}
        <View style={styles.body}>
          {isLoading && !refreshing ? (
            <View style={styles.loading}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading profile details…</Text>
            </View>
          ) : (
            <>
              {error ? (
                <View style={styles.errorBanner}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={20}
                    color={Colors.warning}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.errorTitle}>
                      Couldn&apos;t load full profile
                    </Text>
                    <Text style={styles.errorMessage}>
                      Showing the details saved on this device.
                    </Text>
                  </View>
                  <Pressable
                    onPress={onRetry}
                    style={({ pressed }) => [
                      styles.retryButton,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.retryText}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}

              {view.sections.map((section) => (
                <View key={section.title} style={styles.section}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <View style={styles.card}>
                    {section.rows.map((row, index) => (
                      <Pressable
                        key={row.label}
                        disabled={!row.action}
                        onPress={() => handleAction(row.action, row.value)}
                        style={({ pressed }) => [
                          styles.row,
                          index < section.rows.length - 1 && styles.rowDivider,
                          pressed && row.action && styles.rowPressed,
                        ]}
                      >
                        <View style={styles.rowIcon}>
                          <Ionicons
                            name={row.icon}
                            size={18}
                            color={Colors.secondary}
                          />
                        </View>
                        <View style={styles.rowText}>
                          <Text style={styles.rowLabel}>{row.label}</Text>
                          <Text style={styles.rowValue} selectable>
                            {row.value}
                          </Text>
                        </View>
                        {row.action ? (
                          <Ionicons
                            name={row.action === "call" ? "call" : "send"}
                            size={16}
                            color={Colors.textTertiary}
                          />
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}

              {view.extras.length > 0 ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Additional Details</Text>
                  <View style={styles.card}>
                    {view.extras.map((row, index) => (
                      <View
                        key={row.label}
                        style={[
                          styles.extraRow,
                          index < view.extras.length - 1 && styles.rowDivider,
                        ]}
                      >
                        <Text style={styles.extraLabel}>{row.label}</Text>
                        <Text style={styles.extraValue} selectable>
                          {row.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              <Text style={styles.footnote}>
                To update your profile details, please contact your Trustnet
                administrator.
              </Text>
            </>
          )}

          {children}
        </View>
      </ScrollView>
    </View>
  );
}

const AVATAR_SIZE = 96;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  hero: {
    backgroundColor: Colors.primary,
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.textInverse,
  },
  avatarRing: {
    width: AVATAR_SIZE + 8,
    height: AVATAR_SIZE + 8,
    borderRadius: (AVATAR_SIZE + 8) / 2,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroName: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.textInverse,
    textAlign: "center",
  },
  heroSubtitle: {
    marginTop: 4,
    fontSize: 14,
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(16,185,129,0.18)",
  },
  statusBadgeInactive: {
    backgroundColor: "rgba(245,158,11,0.2)",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textInverse,
  },
  handleBadge: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  handleText: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 20,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: Colors.warningLight,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  errorMessage: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  retryButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: Colors.surface,
  },
  retryText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.primary,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowPressed: {
    backgroundColor: Colors.background,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.infoLight,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontSize: 12,
    color: Colors.textTertiary,
  },
  rowValue: {
    fontSize: 15,
    fontWeight: "500",
    color: Colors.textPrimary,
  },
  extraRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  extraLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  extraValue: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "500",
    color: Colors.textPrimary,
    textAlign: "right",
  },
  footnote: {
    fontSize: 12,
    color: Colors.textTertiary,
    textAlign: "center",
    paddingHorizontal: 24,
    marginTop: 4,
  },
});
