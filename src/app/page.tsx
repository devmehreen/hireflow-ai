"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Brain,
  Calendar,
  FileSearch,
  GitBranch,
  MessageSquare,
  Quote,
  Search,
  Star,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { DashboardPreview } from "@/components/marketing/dashboard-preview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

const features = [
  {
    icon: Brain,
    title: "AI Candidate Matching",
    description:
      "Intelligent scoring ranks applicants against role requirements with clear, explainable insights.",
  },
  {
    icon: FileSearch,
    title: "CV Parsing",
    description:
      "Upload resumes in any format — structured profiles are created automatically from PDF and Word documents.",
  },
  {
    icon: Calendar,
    title: "Interview Scheduling",
    description:
      "Coordinate panels, send reminders, and keep every stakeholder aligned on upcoming conversations.",
  },
  {
    icon: BarChart3,
    title: "Recruitment Analytics",
    description:
      "Track time-to-hire, funnel conversion, and source performance with executive-ready dashboards.",
  },
  {
    icon: MessageSquare,
    title: "Collaboration",
    description:
      "Shared scorecards, team notes, and @mentions keep hiring managers and recruiters in sync.",
  },
  {
    icon: Star,
    title: "Candidate Ranking",
    description:
      "Compare applicants side-by-side with AI-assisted rankings tailored to each open role.",
  },
  {
    icon: Search,
    title: "Smart Search",
    description:
      "Find talent using natural language — describe the ideal candidate and let AI surface the best matches.",
  },
  {
    icon: GitBranch,
    title: "Hiring Pipeline",
    description:
      "Visual kanban boards with configurable stages from application through to signed offer.",
  },
];

const trustLogos = [
  { name: "Meridian Health", industry: "Healthcare", abbr: "MH" },
  { name: "Sterling Capital", industry: "Finance", abbr: "SC" },
  { name: "Urban Retail Group", industry: "Retail", abbr: "UR" },
  { name: "BuildRight Construction", industry: "Construction", abbr: "BR" },
  { name: "Westfield Academy", industry: "Education", abbr: "WA" },
  { name: "Harbour Hotels", industry: "Hospitality", abbr: "HH" },
  { name: "Civic Services UK", industry: "Government", abbr: "CS" },
];

const testimonials = [
  {
    quote:
      "We cut our time-to-hire by six weeks across nursing roles. The pipeline view gives our team clarity we never had in spreadsheets.",
    name: "Rachel Okonkwo",
    title: "Head of Talent Acquisition",
    company: "Meridian Health",
    industry: "Healthcare",
  },
  {
    quote:
      "HireFlow AI handles volume without losing the human touch. Our recruiters spend less time on admin and more time with candidates.",
    name: "David Whitfield",
    title: "Recruitment Director",
    company: "Sterling Capital",
    industry: "Finance",
  },
  {
    quote:
      "From store managers to regional leads, we hire across 200 locations. The AI matching has transformed how we shortlist.",
    name: "Priya Sharma",
    title: "Senior Recruiter",
    company: "Urban Retail Group",
    industry: "Retail",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo href="/" size="md" />
          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="#features"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#trust"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Customers
            </a>
            <Link
              href="/login"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
            <Button asChild>
              <Link href="/register">Get Started</Link>
            </Button>
          </nav>
          <Button asChild className="md:hidden" size="sm">
            <Link href="/register">Get Started</Link>
          </Button>
        </div>
      </header>

      {/* Hero — split layout */}
      <section className="mx-auto max-w-7xl px-6 pb-20 pt-16 md:pb-28 md:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <motion.div
            initial="initial"
            animate="animate"
            transition={{ staggerChildren: 0.1 }}
          >
            <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
              <Badge
                variant="secondary"
                className="mb-6 rounded-lg px-3 py-1 text-xs font-medium"
              >
                Enterprise Applicant Tracking System
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="font-heading text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.25rem]"
            >
              Find the right people.
              <br />
              <span className="text-emerald">Build stronger teams.</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground"
            >
              HireFlow AI helps organisations manage candidates, streamline
              recruitment, and identify the strongest applicants across every
              industry using intelligent automation.
            </motion.p>

            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Button size="lg" asChild>
                <Link href="/register">
                  Explore Platform
                  <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Request Demo</Link>
              </Button>
            </motion.div>

            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-6 text-sm text-muted-foreground"
            >
              Trusted by recruitment teams across healthcare, finance, retail,
              and the public sector.
            </motion.p>
          </motion.div>

          <DashboardPreview className="hidden sm:block" />
        </div>

        {/* Mobile preview */}
        <div className="mt-12 sm:hidden">
          <DashboardPreview />
        </div>
      </section>

      {/* Trust section */}
      <section id="trust" className="border-y border-border/60 bg-card/50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center text-sm font-medium uppercase tracking-wider text-muted-foreground"
          >
            Organisations hiring with HireFlow AI
          </motion.p>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
            {trustLogos.map((logo, i) => (
              <motion.div
                key={logo.name}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="flex flex-col items-center gap-2 rounded-xl border border-border/50 bg-background px-3 py-4 text-center"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/5 font-heading text-sm font-semibold text-primary">
                  {logo.abbr}
                </div>
                <p className="text-xs font-medium leading-tight">{logo.name}</p>
                <p className="text-[10px] text-muted-foreground">{logo.industry}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Everything your talent team needs
            </h2>
            <p className="mt-4 text-muted-foreground">
              From first application to signed offer — one platform built for
              recruiters who hire at scale across every industry.
            </p>
          </motion.div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
                className="surface-card-hover group p-6"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/5 transition-colors group-hover:bg-primary/10">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-heading text-base font-semibold">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-y border-border/60 bg-muted/30 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Trusted by recruitment professionals
            </h2>
            <p className="mt-4 text-muted-foreground">
              Real feedback from talent teams using HireFlow AI every day.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="surface-card flex flex-col p-6"
              >
                <Quote className="h-8 w-8 text-emerald/40" />
                <p className="mt-4 flex-1 text-sm leading-relaxed text-foreground/90">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="mt-6 border-t border-border/60 pt-4">
                  <p className="text-sm font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.company} · {t.industry}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-4xl px-6 text-center"
        >
          <div className="surface-card rounded-3xl px-8 py-14 md:px-16">
            <Users className="mx-auto h-10 w-10 text-emerald" />
            <h2 className="mt-6 font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Ready to transform your hiring?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
              Join leading organisations using HireFlow AI to build world-class
              teams. Set up your workspace and start recruiting today.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/register">
                  Get Started
                  <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Request Demo</Link>
              </Button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 sm:flex-row">
          <Logo href="/" size="sm" />
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} HireFlow AI. All rights reserved.
          </p>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link href="/register" className="transition-colors hover:text-foreground">
              Get Started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
