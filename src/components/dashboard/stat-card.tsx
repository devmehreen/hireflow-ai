"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  subtitle?: string;
  description?: string;
  href?: string;
  icon: LucideIcon;
  iconClassName?: string;
  className?: string;
  index?: number;
}

export function StatCard({
  title,
  value,
  change,
  changeLabel = "vs last period",
  subtitle,
  description,
  href,
  icon: Icon,
  iconClassName,
  className,
  index = 0,
}: StatCardProps) {
  const isPositive = change !== undefined && change >= 0;
  const hasChange = change !== undefined;

  const card = (
    <Card
      className={cn(
        "surface-card-hover",
        href && "transition-colors hover:border-primary/30 hover:bg-muted/20",
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
        <div
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5",
            iconClassName
          )}
        >
          <Icon className="h-4 w-4 text-primary" />
        </div>
      </CardHeader>
      <CardContent>
        <motion.div
          className="font-heading text-2xl font-semibold tracking-tight"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: index * 0.06 + 0.1 }}
        >
          {value}
        </motion.div>
        {subtitle ? (
          <p className="mt-2 line-clamp-1 text-sm font-medium text-foreground">
            {subtitle}
          </p>
        ) : null}
        {description ? (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        ) : null}
        {hasChange && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            {isPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-emerald" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 text-destructive" />
            )}
            <span
              className={cn(
                "font-medium",
                isPositive ? "text-emerald" : "text-destructive"
              )}
            >
              {isPositive ? "+" : ""}
              {change}%
            </span>
            <span className="text-muted-foreground">{changeLabel}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: "easeOut" }}
    >
      {href ? (
        <Link href={href} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {card}
        </Link>
      ) : (
        card
      )}
    </motion.div>
  );
}
