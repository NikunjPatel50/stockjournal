"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useSettings } from "@/components/settings/settings-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type {
  OptionsDeskSettings,
  StocksDeskSettings,
  TradeStyle,
} from "@/lib/settings";

const numberField = z
  .union([z.number(), z.string()])
  .transform((v) => (typeof v === "string" ? Number(v) : v))
  .refine((v) => Number.isFinite(v) && v >= 0, "Must be a valid number");

const guardrailsSchema = z.object({
  maxRiskMode: z.enum(["percent", "fixed"]),
  maxRiskValue: numberField,
  defaultRiskReward: z.string().min(3),
  dailyMaxDrawdown: numberField,
  dailyMaxDrawdownMode: z.enum(["percent", "fixed"]),
  maxConsecutiveLosses: numberField.pipe(z.number().int().min(1).max(20)),
});

const stocksSchema = z.object({
  commission: numberField,
  commissionMode: z.enum(["per_trade", "per_share"]),
  risk: guardrailsSchema,
  defaultStopPct: numberField,
  defaultTargetPct: numberField,
  includeCommissionInPnl: z.boolean(),
  defaultStyle: z.enum(["intraday", "swing", "position"]),
  showRMultipleInJournal: z.boolean(),
  warnOvernightExposure: z.boolean(),
  warnBeforeMarketCloseMins: numberField.pipe(z.number().int().min(0).max(120)),
});

const optionsSchema = z.object({
  commission: numberField,
  commissionMode: z.enum(["per_order", "per_lot"]),
  risk: guardrailsSchema,
  defaultContracts: numberField.pipe(z.number().int().min(1).max(9999)),
  maxOpenPositions: numberField.pipe(z.number().int().min(0).max(500)),
  maxPremiumAtRiskPct: numberField,
  exitPlan: z.object({
    profitTargetPct: numberField.pipe(z.number().min(1).max(100)),
    lossMultiple: numberField.pipe(z.number().min(0.5).max(10)),
    debitStopPct: numberField.pipe(z.number().min(1).max(100)),
  }),
  verdictProfitPct: numberField.pipe(z.number().min(1).max(100)),
  showPopInDetail: z.boolean(),
  showPayoffOnLog: z.boolean(),
  highlightDteDays: numberField.pipe(z.number().int().min(0).max(90)),
  chainRefreshSec: numberField.pipe(z.number().int().min(5).max(120)),
});

type StocksInput = z.input<typeof stocksSchema>;
type StocksValues = z.output<typeof stocksSchema>;
type OptionsInput = z.input<typeof optionsSchema>;
type OptionsValues = z.output<typeof optionsSchema>;

function GuardrailFields({
  register,
  watch,
  setValue,
}: {
  register: ReturnType<typeof useForm<StocksInput>>["register"];
  watch: ReturnType<typeof useForm<StocksInput>>["watch"];
  setValue: ReturnType<typeof useForm<StocksInput>>["setValue"];
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Max risk mode</Label>
          <Select
            value={watch("risk.maxRiskMode")}
            onValueChange={(v) =>
              v && setValue("risk.maxRiskMode", v as "percent" | "fixed")
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">% of account</SelectItem>
              <SelectItem value="fixed">Fixed amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Max risk per trade</Label>
          <Input type="number" step="any" {...register("risk.maxRiskValue")} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Default risk / reward</Label>
          <Input placeholder="1:2" {...register("risk.defaultRiskReward")} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="mb-3 text-sm font-semibold">Circuit breakers</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Daily drawdown mode</Label>
            <Select
              value={watch("risk.dailyMaxDrawdownMode")}
              onValueChange={(v) =>
                v &&
                setValue("risk.dailyMaxDrawdownMode", v as "percent" | "fixed")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percent">Percent</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Daily drawdown limit</Label>
            <Input
              type="number"
              step="any"
              {...register("risk.dailyMaxDrawdown")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Max consecutive losses</Label>
            <Input
              type="number"
              min={1}
              max={20}
              {...register("risk.maxConsecutiveLosses")}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function StocksRiskForm({
  desk,
  onSave,
}: {
  desk: StocksDeskSettings;
  onSave: (values: StocksValues) => void;
}) {
  const form = useForm<StocksInput, unknown, StocksValues>({
    resolver: zodResolver(stocksSchema),
    defaultValues: desk,
  });

  useEffect(() => {
    form.reset(desk);
  }, [desk, form]);

  return (
    <form onSubmit={form.handleSubmit(onSave)}>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Default commission / fee</Label>
            <Input type="number" step="any" {...form.register("commission")} />
          </div>
          <div className="space-y-1.5">
            <Label>Commission mode</Label>
            <Select
              value={form.watch("commissionMode")}
              onValueChange={(v) =>
                v &&
                form.setValue(
                  "commissionMode",
                  v as StocksDeskSettings["commissionMode"]
                )
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="per_trade">Per trade</SelectItem>
                <SelectItem value="per_share">Per share</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Default stop (%)</Label>
            <Input
              type="number"
              step="any"
              {...form.register("defaultStopPct")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Default target (%)</Label>
            <Input
              type="number"
              step="any"
              {...form.register("defaultTargetPct")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Default hold style</Label>
            <Select
              value={form.watch("defaultStyle")}
              onValueChange={(v) =>
                v && form.setValue("defaultStyle", v as TradeStyle)
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="intraday">Intraday</SelectItem>
                <SelectItem value="swing">Swing</SelectItem>
                <SelectItem value="position">Position</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Warn before close (minutes)</Label>
            <Input
              type="number"
              min={0}
              max={120}
              {...form.register("warnBeforeMarketCloseMins")}
            />
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Include fees in P&amp;L</p>
              <p className="text-xs text-muted-foreground">
                Subtract default commission when computing net trade P&amp;L
              </p>
            </div>
            <Switch
              checked={form.watch("includeCommissionInPnl")}
              onCheckedChange={(v) =>
                form.setValue("includeCommissionInPnl", v)
              }
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Show R-multiple in journal</p>
              <p className="text-xs text-muted-foreground">
                Display planned and realized R on stock rows
              </p>
            </div>
            <Switch
              checked={form.watch("showRMultipleInJournal")}
              onCheckedChange={(v) =>
                form.setValue("showRMultipleInJournal", v)
              }
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Overnight exposure alerts</p>
              <p className="text-xs text-muted-foreground">
                Surface open intraday positions held past the session
              </p>
            </div>
            <Switch
              checked={form.watch("warnOvernightExposure")}
              onCheckedChange={(v) =>
                form.setValue("warnOvernightExposure", v)
              }
            />
          </div>
        </div>

        <GuardrailFields
          register={form.register}
          watch={form.watch}
          setValue={form.setValue}
        />
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-600/90"
        >
          Save stock defaults
        </Button>
      </CardFooter>
    </form>
  );
}

function OptionsGuardrailFields({
  register,
  watch,
  setValue,
}: {
  register: ReturnType<typeof useForm<OptionsInput>>["register"];
  watch: ReturnType<typeof useForm<OptionsInput>>["watch"];
  setValue: ReturnType<typeof useForm<OptionsInput>>["setValue"];
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Max risk mode</Label>
          <Select
            value={watch("risk.maxRiskMode")}
            onValueChange={(v) =>
              v && setValue("risk.maxRiskMode", v as "percent" | "fixed")
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">% of account</SelectItem>
              <SelectItem value="fixed">Fixed amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Max risk per structure</Label>
          <Input type="number" step="any" {...register("risk.maxRiskValue")} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Default risk / reward (premium)</Label>
          <Input placeholder="1:2" {...register("risk.defaultRiskReward")} />
        </div>
      </div>
      <Separator />
      <div>
        <h4 className="mb-3 text-sm font-semibold">Circuit breakers</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Daily drawdown mode</Label>
            <Select
              value={watch("risk.dailyMaxDrawdownMode")}
              onValueChange={(v) =>
                v &&
                setValue("risk.dailyMaxDrawdownMode", v as "percent" | "fixed")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percent">Percent</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Daily drawdown limit</Label>
            <Input
              type="number"
              step="any"
              {...register("risk.dailyMaxDrawdown")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Max consecutive losses</Label>
            <Input
              type="number"
              min={1}
              max={20}
              {...register("risk.maxConsecutiveLosses")}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function OptionsRiskForm({
  desk,
  onSave,
}: {
  desk: OptionsDeskSettings;
  onSave: (values: OptionsValues) => void;
}) {
  const form = useForm<OptionsInput, unknown, OptionsValues>({
    resolver: zodResolver(optionsSchema),
    defaultValues: desk,
  });

  useEffect(() => {
    form.reset(desk);
  }, [desk, form]);

  return (
    <form onSubmit={form.handleSubmit(onSave)}>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Default commission / fee</Label>
            <Input type="number" step="any" {...form.register("commission")} />
          </div>
          <div className="space-y-1.5">
            <Label>Commission mode</Label>
            <Select
              value={form.watch("commissionMode")}
              onValueChange={(v) =>
                v &&
                form.setValue(
                  "commissionMode",
                  v as OptionsDeskSettings["commissionMode"]
                )
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="per_order">Per order</SelectItem>
                <SelectItem value="per_lot">Per lot</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Default contracts (lots)</Label>
            <Input
              type="number"
              min={1}
              {...form.register("defaultContracts")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max open positions</Label>
            <Input
              type="number"
              min={0}
              {...form.register("maxOpenPositions")}
            />
            <p className="text-xs text-muted-foreground">0 = no limit</p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Max premium at risk (% of account)</Label>
            <Input
              type="number"
              step="any"
              {...form.register("maxPremiumAtRiskPct")}
            />
            <p className="text-xs text-muted-foreground">
              Soft cap when logging new structures. 0 = off.
            </p>
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold">Exit plan defaults</h4>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Profit target (% of max)</Label>
              <Input
                type="number"
                {...form.register("exitPlan.profitTargetPct")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Credit stop (× premium)</Label>
              <Input
                type="number"
                step="any"
                {...form.register("exitPlan.lossMultiple")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Debit stop (% lost)</Label>
              <Input
                type="number"
                {...form.register("exitPlan.debitStopPct")}
              />
            </div>
          </div>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold">Journal &amp; marks</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Verdict exit at (% of max profit)</Label>
              <Input
                type="number"
                {...form.register("verdictProfitPct")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Highlight DTE at or below</Label>
              <Input
                type="number"
                min={0}
                {...form.register("highlightDteDays")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Chain refresh (seconds)</Label>
              <Input
                type="number"
                min={5}
                {...form.register("chainRefreshSec")}
              />
            </div>
          </div>
          <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Show POP in detail</p>
                <p className="text-xs text-muted-foreground">
                  Chance of profit on the expanded position card
                </p>
              </div>
              <Switch
                checked={form.watch("showPopInDetail")}
                onCheckedChange={(v) => form.setValue("showPopInDetail", v)}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Payoff summary when logging</p>
                <p className="text-xs text-muted-foreground">
                  Show max profit / loss tiles in the log modal
                </p>
              </div>
              <Switch
                checked={form.watch("showPayoffOnLog")}
                onCheckedChange={(v) => form.setValue("showPayoffOnLog", v)}
              />
            </div>
          </div>
        </div>

        <OptionsGuardrailFields
          register={form.register}
          watch={form.watch}
          setValue={form.setValue}
        />
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-600/90"
        >
          Save options defaults
        </Button>
      </CardFooter>
    </form>
  );
}

export function StocksRiskSettings() {
  const { settings, updateSettings } = useSettings();

  function saveStocks(values: StocksValues) {
    updateSettings((prev) => ({
      ...prev,
      stocks: { ...prev.stocks, ...values },
    }));
    toast.success("Stock trading defaults saved");
  }

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>Trading &amp; risk</CardTitle>
        <CardDescription>
          Commissions, sizing defaults, and circuit breakers for the stock
          journal
        </CardDescription>
      </CardHeader>
      <StocksRiskForm desk={settings.stocks} onSave={saveStocks} />
    </Card>
  );
}

export function OptionsRiskSettings() {
  const { settings, updateSettings } = useSettings();

  function saveOptions(values: OptionsValues) {
    updateSettings((prev) => ({
      ...prev,
      options: { ...prev.options, ...values },
    }));
    toast.success("Options trading defaults saved");
  }

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>Trading &amp; risk</CardTitle>
        <CardDescription>
          Exit plans, verdict rules, marks, and guardrails for the options desk
        </CardDescription>
      </CardHeader>
      <OptionsRiskForm desk={settings.options} onSave={saveOptions} />
    </Card>
  );
}
