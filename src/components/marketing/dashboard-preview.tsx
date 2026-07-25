"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  Calendar,
  ChevronRight,
  MapPin,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const PREVIEW_CANDIDATES = [
  {
    name: "Sarah Mitchell",
    role: "Senior Nurse Practitioner",
    location: "Manchester, UK",
    score: 94,
    stage: "Interview",
    initials: "SM",
    color: "bg-emerald/15 text-emerald",
  },
  {
    name: "James Okonkwo",
    role: "Financial Analyst",
    location: "London, UK",
    score: 88,
    stage: "Screening",
    initials: "JO",
    color: "bg-primary/10 text-primary",
  },
  {
    name: "Emma Rodriguez",
    role: "Store Operations Manager",
    location: "Birmingham, UK",
    score: 91,
    stage: "Offer",
    initials: "ER",
    color: "bg-amber/15 text-amber",
  },
];

const PIPELINE = [
  { stage: "Applied", count: 142, width: "100%" },
  { stage: "Screening", count: 86, width: "60%" },
  { stage: "Interview", count: 34, width: "24%" },
  { stage: "Offer", count: 12, width: "8%" },
];

const ACTIVITY = [
  { text: "CV parsed for Marcus Chen", time: "2m ago" },
  { text: "Interview scheduled — 2:30 PM", time: "18m ago" },
  { text: "AI match: 96% for DevOps role", time: "1h ago" },
];

interface DashboardPreviewProps {
  className?: string;
}

export function DashboardPreview({ className }: DashboardPreviewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
      className={cn("relative", className)}
    >
      <div className="absolute -inset-4 rounded-3xl bg-primary/5 blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-soft-xl">
        {/* Window chrome */}
        <div className="flex items-center gap-2 border-b border-border/60 bg-muted/30 px-4 py-3">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
          </div>
          <span className="ml-2 text-xs font-medium text-muted-foreground">
            HireFlow AI — Recruitment Overview
          </span>
        </div>

        <div className="p-4 md:p-5">
          {/* Stats row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Open Jobs", value: "24", icon: TrendingUp },
              { label: "Active Candidates", value: "847", icon: Users },
              { label: "Interviews Today", value: "6", icon: Calendar },
              { label: "Offers Pending", value: "3", icon: Sparkles },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-border/60 bg-background/60 p-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {stat.label}
                  </p>
                  <stat.icon className="h-3.5 w-3.5 text-muted-foreground/60" />
                </div>
                <p className="mt-1 font-heading text-xl font-semibold">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            {/* Candidates list */}
            <div className="lg:col-span-3">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Top Candidates
                </h4>
                <Badge variant="secondary" className="text-[10px]">
                  AI Ranked
                </Badge>
              </div>
              <div className="space-y-2">
                {PREVIEW_CANDIDATES.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/50 p-3 transition-colors hover:bg-muted/30"
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className={cn("text-xs font-semibold", c.color)}>
                        {c.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{c.role}</p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-xs font-semibold text-emerald">{c.score}%</p>
                      <p className="text-[10px] text-muted-foreground">{c.stage}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pipeline + activity */}
            <div className="space-y-4 lg:col-span-2">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Hiring Pipeline
                  </h4>
                </div>
                <div className="space-y-2">
                  {PIPELINE.map((p) => (
                    <div key={p.stage}>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-muted-foreground">{p.stage}</span>
                        <span className="font-medium">{p.count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{ width: p.width }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recruiter Activity
                </h4>
                <div className="space-y-2">
                  {ACTIVITY.map((a) => (
                    <div
                      key={a.text}
                      className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2"
                    >
                      <p className="text-[11px] leading-snug text-foreground/80">{a.text}</p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{a.time}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-emerald/20 bg-emerald/5 p-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald" />
                  <p className="text-[11px] font-medium text-emerald">AI Recommendation</p>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  3 candidates match your open Senior Engineer role with 90%+ fit
                </p>
                <button
                  type="button"
                  className="mt-2 flex items-center gap-1 text-[11px] font-medium text-primary"
                >
                  Review matches
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Analytics strip */}
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-border/50 bg-muted/20 px-4 py-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[11px] text-muted-foreground">
                Avg. time to hire: <strong className="text-foreground">18 days</strong>
              </span>
            </div>
            <div className="h-3 w-px bg-border" />
            <span className="text-[11px] text-muted-foreground">
              Top source: <strong className="text-foreground">LinkedIn</strong>
            </span>
            <div className="h-3 w-px bg-border" />
            <span className="text-[11px] text-muted-foreground">
              Pipeline health: <strong className="text-emerald">Strong</strong>
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
