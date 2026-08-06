"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Brain,
  Calendar,
  FileSearch,
  GitBranch,
  MessageSquare,
  Search,
  Workflow,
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
    icon: Bot,
    title: "AI Recruitment Assistant",
    description:
      "Ask hiring questions in natural language, compare candidates, generate recruiter emails, and get AI-powered recruitment support.",
  },
  {
    icon: FileSearch,
    title: "CV Parsing",
    description:
      "Extract structured candidate profiles from PDF and Word documents automatically.",
  },
  {
    icon: Brain,
    title: "AI Candidate Matching",
    description:
      "Score and rank applicants against role requirements with explainable AI analysis.",
  },
  {
    icon: Calendar,
    title: "Interview Scheduling",
    description:
      "Schedule interviews, assign team members, and manage upcoming interviews.",
  },
  {
    icon: BarChart3,
    title: "Recruitment Analytics",
    description:
      "Visualise time-to-hire, funnel conversion, and candidate source breakdowns.",
  },
  {
    icon: MessageSquare,
    title: "Team Collaboration",
    description:
      "Share candidate notes, @mentions, and interview feedback across your team.",
  },
  {
    icon: Search,
    title: "Natural Language Search",
    description:
      "Find candidates across your talent pool using natural language queries.",
  },
  {
    icon: GitBranch,
    title: "Hiring Pipeline",
    description:
      "Manage candidates through hiring stages from application to offer.",
  },
];

const industries = [
  { name: "Meridian Health", industry: "Healthcare", abbr: "MH" },
  { name: "Sterling Capital", industry: "Finance", abbr: "SC" },
  { name: "Urban Retail Group", industry: "Retail", abbr: "UR" },
  { name: "BuildRight Construction", industry: "Construction", abbr: "BR" },
  { name: "Westfield Academy", industry: "Education", abbr: "WA" },
  { name: "Harbour Hotels", industry: "Hospitality", abbr: "HH" },
  { name: "Civic Services UK", industry: "Government", abbr: "CS" },
];

const workflows = [
  {
    icon: FileSearch,
    title: "CV intake and parsing",
    description:
      "Upload a resume and watch the platform extract skills, experience, and contact details into a structured candidate profile.",
  },
  {
    icon: Search,
    title: "Natural language search",
    description:
      "Query your talent pool in plain English — for example, finding nurses with ICU experience or analysts with sector-specific qualifications.",
  },
  {
    icon: Workflow,
    title: "Pipeline management",
    description:
      "Move candidates through screening, interview, and offer stages with a drag-and-drop kanban board and stage history.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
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
              href="#industries"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Industries
            </a>
            <Link
              href="/login"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
            <Button asChild>
              <Link href="/register">Launch Workspace</Link>
            </Button>
          </nav>
          <Button asChild className="md:hidden" size="sm">
            <Link href="/register">Launch Workspace</Link>
          </Button>
        </div>
      </header>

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
                Full-stack portfolio project
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="font-heading text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.25rem]"
            >
              AI-Powered Recruitment,{" "}
              <span className="text-emerald">Reimagined</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground"
            >
              HireFlow helps recruiters manage candidates, analyse CVs with AI,
              search talent using natural language, collaborate with hiring teams,
              and streamline every stage of recruitment from application to offer.
            </motion.p>

            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Button size="lg" asChild>
                <Link href="/register">
                  Launch Workspace
                  <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Explore Dashboard</Link>
              </Button>
            </motion.div>

            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-6 text-sm text-muted-foreground"
            >
              Built with Next.js, TypeScript, PostgreSQL and the Google Gemini
              API — designed to showcase full-stack engineering, AI integration
              and modern recruitment workflows.
            </motion.p>
          </motion.div>

          <DashboardPreview className="hidden sm:block" />
        </div>

        <div className="mt-12 sm:hidden">
          <DashboardPreview />
        </div>
      </section>

      <section id="industries" className="border-y border-border/60 bg-card/50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
              Multi-industry recruitment workflows
            </h2>
            <p className="mt-3 text-muted-foreground">
              Demo data covers hiring scenarios across healthcare, finance,
              retail, construction, education, and the public sector.
            </p>
          </motion.div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
            {industries.map((item, i) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="flex flex-col items-center gap-2 rounded-xl border border-border/50 bg-background px-3 py-4 text-center"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/5 font-heading text-sm font-semibold text-primary">
                  {item.abbr}
                </div>
                <p className="text-xs font-medium leading-tight">{item.name}</p>
                <p className="text-[10px] text-muted-foreground">{item.industry}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Platform features
            </h2>
            <p className="mt-4 text-muted-foreground">
              A complete applicant tracking system covering the full recruitment
              lifecycle, from CV upload to analytics.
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

      <section className="border-y border-border/60 bg-muted/30 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Core workflows
            </h2>
            <p className="mt-4 text-muted-foreground">
              Three representative flows that demonstrate how the platform handles
              real recruitment tasks.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {workflows.map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="surface-card p-6"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald/10">
                  <item.icon className="h-5 w-5 text-emerald" />
                </div>
                <h3 className="font-heading text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-4xl px-6 text-center"
        >
          <div className="surface-card rounded-3xl px-8 py-14 md:px-16">
            <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Explore the platform
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
              Launch a workspace to browse the dashboard, candidate pipeline,
              AI scoring, and analytics — or sign in with the demo account to
              jump straight in.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/register">
                  Launch Workspace
                  <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">Explore Dashboard</Link>
              </Button>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-border/60 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 sm:flex-row">
          <Logo href="/" size="sm" />
          <p className="text-sm text-muted-foreground">
            Portfolio project · © {new Date().getFullYear()} HireFlow AI
          </p>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link href="/register" className="transition-colors hover:text-foreground">
              Open Workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
