"use client"

import { createContext, useContext, useId, useState } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { motion, useReducedMotion } from "framer-motion"

import { pillIndicatorClass, pillSpringTransition } from "@/lib/pill-motion"
import { cn } from "@/lib/utils"

const SelectedTabValueContext = createContext<unknown>(undefined)

function Tabs({
  className,
  orientation = "horizontal",
  value,
  defaultValue,
  onValueChange,
  ...props
}: TabsPrimitive.Root.Props) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)
  const selected = value !== undefined ? value : uncontrolledValue

  return (
    <SelectedTabValueContext.Provider value={selected}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-orientation={orientation}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next, details) => {
          if (value === undefined) setUncontrolledValue(next)
          onValueChange?.(next, details)
        }}
        className={cn(
          "group/tabs flex gap-2 data-horizontal:flex-col",
          className
        )}
        {...props}
      />
    </SelectedTabValueContext.Provider>
  )
}

const tabsListVariants = cva(
  "group/tabs-list relative inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
        pill: "h-9 gap-0.5 rounded-full border-2 border-foreground/35 bg-card p-1 shadow-none group-data-horizontal/tabs:h-9",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const PillMotionLayoutContext = createContext<string | null>(null)

function TabsList({
  className,
  variant = "default",
  animatedPill = true,
  pillLayoutId,
  ...props
}: TabsPrimitive.List.Props &
  VariantProps<typeof tabsListVariants> & {
    /** Spring-sliding pill highlight (pill variant only). */
    animatedPill?: boolean
    /** Shared layout id when multiple pill groups need distinct motion groups. */
    pillLayoutId?: string
  }) {
  const autoId = useId()
  const motionLayoutId =
    variant === "pill" && animatedPill ? (pillLayoutId ?? `pill-tabs-${autoId}`) : null

  return (
    <PillMotionLayoutContext.Provider value={motionLayoutId}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(tabsListVariants({ variant }), className)}
        {...props}
      />
    </PillMotionLayoutContext.Provider>
  )
}

function TabsTrigger({ className, value, children, ...props }: TabsPrimitive.Tab.Props) {
  const pillLayoutId = useContext(PillMotionLayoutContext)
  const reduceMotion = useReducedMotion()
  const selected = useContext(SelectedTabValueContext)
  const active = value != null && selected === value

  const pillMotion = pillLayoutId != null

  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      value={value}
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-[color,background-color,border-color,box-shadow] duration-150 ease-out group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground data-active:shadow-sm group-data-[variant=default]/tabs-list:data-active:ring-1 group-data-[variant=default]/tabs-list:data-active:ring-border/80 dark:data-active:border-input dark:data-active:bg-card dark:data-active:text-foreground dark:group-data-[variant=default]/tabs-list:data-active:ring-border",
        pillMotion
          ? "group-data-[variant=pill]/tabs-list:h-7 group-data-[variant=pill]/tabs-list:flex-none group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:border-transparent group-data-[variant=pill]/tabs-list:px-3 group-data-[variant=pill]/tabs-list:text-xs group-data-[variant=pill]/tabs-list:font-medium group-data-[variant=pill]/tabs-list:shadow-none group-data-[variant=pill]/tabs-list:bg-transparent group-data-[variant=pill]/tabs-list:data-active:border-transparent group-data-[variant=pill]/tabs-list:data-active:bg-transparent group-data-[variant=pill]/tabs-list:data-active:text-white group-data-[variant=pill]/tabs-list:data-active:shadow-none group-data-[variant=pill]/tabs-list:data-active:ring-0 dark:group-data-[variant=pill]/tabs-list:data-active:bg-transparent dark:group-data-[variant=pill]/tabs-list:data-active:text-white dark:group-data-[variant=pill]/tabs-list:data-active:ring-0"
          : "group-data-[variant=pill]/tabs-list:h-7 group-data-[variant=pill]/tabs-list:flex-none group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:border-transparent group-data-[variant=pill]/tabs-list:px-3 group-data-[variant=pill]/tabs-list:text-xs group-data-[variant=pill]/tabs-list:font-medium group-data-[variant=pill]/tabs-list:shadow-none group-data-[variant=pill]/tabs-list:data-active:border-transparent group-data-[variant=pill]/tabs-list:data-active:bg-emerald-600 group-data-[variant=pill]/tabs-list:data-active:text-white group-data-[variant=pill]/tabs-list:data-active:shadow-[0_1px_6px_rgba(16,185,129,0.45)] group-data-[variant=pill]/tabs-list:data-active:ring-0 dark:group-data-[variant=pill]/tabs-list:data-active:border-transparent dark:group-data-[variant=pill]/tabs-list:data-active:bg-emerald-600 dark:group-data-[variant=pill]/tabs-list:data-active:text-white dark:group-data-[variant=pill]/tabs-list:data-active:ring-0",
        !pillMotion &&
          (active
            ? "text-foreground"
            : "group-data-[variant=pill]/tabs-list:text-muted-foreground group-data-[variant=pill]/tabs-list:hover:text-foreground"),
        pillMotion &&
          (active
            ? "text-white"
            : "text-muted-foreground group-data-[variant=pill]/tabs-list:hover:text-foreground"),
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className
      )}
      {...props}
    >
      {pillMotion && active ? (
        <motion.span
          layoutId={pillLayoutId}
          className={pillIndicatorClass}
          transition={pillSpringTransition(!!reduceMotion)}
        />
      ) : null}
      {pillMotion ? (
        <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
      ) : (
        children
      )}
    </TabsPrimitive.Tab>
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }