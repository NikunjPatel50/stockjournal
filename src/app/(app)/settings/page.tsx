"use client";

import { useEffect, useState } from "react";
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
import { cn } from "@/lib/utils";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";

const NAV = [
  {
    value: "profile",
    label: "Profile & account",
    description: "Name, currency, balance",
    icon: UserRound,
    section: "account" as const,
  },
  {
    value: "password",
    label: "Password",
    description: "Sign-in security",
    icon: KeyRound,
    section: "account" as const,
  },
  {
    value: "stocks",
    label: "Stocks desk",
    description: "Risk, journal, alerts",
    icon: LineChart,
    section: "desk" as const,
  },
  {
    value: "options",
    label: "Options desk",
    description: "Exit plan, verdict, tags",
    icon: Layers,
    section: "desk" as const,
  },
  {
    value: "display",
    label: "Display",
    description: "Theme and layout",
    icon: Palette,
    section: "account" as const,
  },
  {
    value: "data",
    label: "Data",
    description: "Backup and export",
    icon: Database,
    section: "account" as const,
  },
] as const;

type TabValue = (typeof NAV)[number]["value"];

const LEGACY_TAB: Record<string, TabValue> = {
  risk: "stocks",
  customization: "options",
};

function resolveTab(value: string | null): TabValue {
  if (value && value in LEGACY_TAB) {
    return LEGACY_TAB[value];
  }
  if (value && NAV.some((item) => item.value === value)) {
    return value as TabValue;
  }
  return "profile";
}

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [tab, setTab] = useState<TabValue>(() => resolveTab(tabParam));

  useEffect(() => {
    setTab(resolveTab(tabParam));
  }, [tabParam]);

  let lastSection: (typeof NAV)[number]["section"] | null = null;

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <AppPageHeader eyebrow="Workspace" title="Settings" />

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-none lg:flex">
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (NAV.some((item) => item.value === value)) {
              setTab(value as TabValue);
            }
          }}
          orientation="vertical"
          className="w-full gap-0 lg:flex-row"
        >
          <aside className="min-w-0 border-b border-border bg-muted/30 p-3 lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
            <TabsList
              variant="line"
              className="h-auto w-full min-w-0 flex-row gap-1 overflow-x-auto bg-transparent p-0 [-ms-overflow-style:none] [scrollbar-width:none] lg:flex-col lg:items-stretch lg:gap-0.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
            >
              {NAV.map((item) => {
                const Icon = item.icon;
                const active = tab === item.value;
                const showDeskHeading =
                  item.section === "desk" && lastSection !== "desk";
                lastSection = item.section;

                return (
                  <div key={item.value} className="contents">
                    {showDeskHeading ? (
                      <p className="mt-2 hidden px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:block">
                        Trading desks
                      </p>
                    ) : null}
                    <TabsTrigger
                      value={item.value}
                      className={cn(
                        "h-auto w-full shrink-0 flex-col items-start gap-0.5 rounded-md border border-transparent px-3 py-2.5 text-left after:hidden lg:shrink",
                        "data-active:border-border/60 data-active:bg-background data-active:shadow-sm",
                        "hover:bg-background/60",
                        item.section === "desk" &&
                          "data-active:border-emerald-500/30 data-active:bg-emerald-500/5"
                      )}
                    >
                      <span className="flex w-full items-center gap-2 text-sm font-medium whitespace-nowrap">
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            active
                              ? item.section === "desk"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-foreground"
                              : "text-muted-foreground"
                          )}
                        />
                        {item.label}
                      </span>
                      <span className="hidden w-full pl-6 text-xs font-normal text-muted-foreground lg:block">
                        {item.description}
                      </span>
                    </TabsTrigger>
                  </div>
                );
              })}
            </TabsList>
          </aside>

          <div className="min-w-0 flex-1 bg-card">
            <TabsContent value="profile" className="mt-0">
              {tab === "profile" ? <ProfileSettings /> : null}
            </TabsContent>
            <TabsContent value="password" className="mt-0 p-4 sm:p-6">
              {tab === "password" ? <PasswordSettings /> : null}
            </TabsContent>
            <TabsContent value="stocks" className="mt-0 p-4 sm:p-6">
              {tab === "stocks" ? <DeskSettingsPanel desk="stocks" /> : null}
            </TabsContent>
            <TabsContent value="options" className="mt-0 p-4 sm:p-6">
              {tab === "options" ? <DeskSettingsPanel desk="options" /> : null}
            </TabsContent>
            <TabsContent value="display" className="mt-0 p-4 sm:p-6">
              {tab === "display" ? <DisplaySettings /> : null}
            </TabsContent>
            <TabsContent value="data" className="mt-0 p-4 sm:p-6">
              {tab === "data" ? <DataSettings /> : null}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
