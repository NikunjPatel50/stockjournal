"use client";

import { useSearchParams } from "next/navigation";
import {
  Database,
  KeyRound,
  Layers,
  LineChart,
  Palette,
  UserRound,
} from "lucide-react";
import { DeskSettingsPanel } from "@/components/settings/desk-settings-panel";
import { DataSettings } from "@/components/settings/data-settings";
import { DisplaySettings } from "@/components/settings/display-settings";
import { PasswordSettings } from "@/components/settings/password-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { AppPageHeader } from "@/components/app-page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";

const NAV = [
  {
    value: "profile",
    label: "Profile & account",
    icon: UserRound,
  },
  {
    value: "password",
    label: "Password",
    icon: KeyRound,
  },
  {
    value: "stocks",
    label: "Stocks desk",
    icon: LineChart,
  },
  {
    value: "options",
    label: "Options desk",
    icon: Layers,
  },
  {
    value: "display",
    label: "Display",
    icon: Palette,
  },
  {
    value: "data",
    label: "Data",
    icon: Database,
  },
] as const;

type TabValue = (typeof NAV)[number]["value"];

const LEGACY_TAB: Record<string, TabValue> = {
  risk: "stocks",
  customization: "options",
};

function resolveTab(value: string | null): TabValue {
  if (value && Object.hasOwn(LEGACY_TAB, value)) {
    return LEGACY_TAB[value];
  }
  if (value && NAV.some((item) => item.value === value)) {
    return value as TabValue;
  }
  return "profile";
}

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const tab = resolveTab(searchParams.get("tab"));

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <AppPageHeader title="Settings" />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (typeof value !== "string" || !NAV.some((item) => item.value === value)) return;
          const url = new URL(window.location.href);
          url.searchParams.set("tab", value);
          window.history.replaceState(null, "", url);
        }}
        className="w-full min-w-0 flex-1 gap-5"
      >
        <TabsList
          aria-label="Settings sections"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-border bg-card p-1.5 sm:grid-cols-3 xl:grid-cols-6 group-data-horizontal/tabs:h-auto"
        >
          {NAV.map(({ value, icon: Icon, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-11 justify-start gap-2 rounded-xl px-3 text-sm hover:bg-muted data-active:bg-[#27594e] data-active:text-white dark:data-active:bg-[#27594e] dark:data-active:text-white xl:justify-center"
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="min-w-0 [&_[data-slot=card]]:rounded-2xl [&_[data-slot=card]]:shadow-none [&_[data-slot=card-header]]:border-b [&_[data-slot=card-header]]:border-border/70 [&_[data-slot=card-header]]:pb-4 [&_[data-slot=card-title]]:text-lg">
            <TabsContent value="profile" className="mt-0">
              {tab === "profile" ? <ProfileSettings /> : null}
            </TabsContent>
            <TabsContent value="password" className="mt-0">
              {tab === "password" ? <PasswordSettings /> : null}
            </TabsContent>
            <TabsContent value="stocks" className="mt-0">
              {tab === "stocks" ? <DeskSettingsPanel desk="stocks" /> : null}
            </TabsContent>
            <TabsContent value="options" className="mt-0">
              {tab === "options" ? <DeskSettingsPanel desk="options" /> : null}
            </TabsContent>
            <TabsContent value="display" className="mt-0">
              {tab === "display" ? <DisplaySettings /> : null}
            </TabsContent>
            <TabsContent value="data" className="mt-0">
              {tab === "data" ? <DataSettings /> : null}
            </TabsContent>
          </div>
      </Tabs>
    </div>
  );
}
