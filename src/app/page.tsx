"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Brain,
  Building2,
  CheckCircle2,
  Globe2,
  Shield,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
};

const features = [
  {
    icon: Brain,
    title: "AI-Powered Screening",
    description:
      "Automatically score and rank candidates against job requirements with explainable AI insights.",
  },
  {
    icon: Zap,
    title: "Intelligent Pipeline",
    description:
      "Drag-and-drop kanban boards with smart stage recommendations and automated workflows.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Analytics",
    description:
      "Track time-to-hire, funnel conversion, and source performance with executive dashboards.",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description:
      "SOC 2 ready architecture with MFA, role-based access, and comprehensive audit logging.",
  },
  {
    icon: Users,
    title: "Collaborative Hiring",
    description:
      "Shared scorecards, interview scheduling, and team notes with @mentions and notifications.",
  },
  {
    icon: Globe2,
    title: "Multi-Industry Ready",
    description:
      "Pre-built templates for healthcare, finance, technology, retail, and professional services.",
  },
];

const industries = [
  "Technology",
  "Healthcare",
  "Financial Services",
  "Professional Services",
  "Retail & Hospitality",
  "Manufacturing",
];

const stats = [
  { value: "68%", label: "Faster time-to-hire" },
  { value: "3.2×", label: "Recruiter productivity" },
  { value: "94%", label: "Hiring manager satisfaction" },
  { value: "500+", label: "Enterprise teams" },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 top-0 h-[600px] w-[600px] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-40 top-1/3 h-[500px] w-[500px] rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-[400px] w-[800px] -translate-x-1/2 rounded-full bg-blue-500/5 blur-3xl" />
      </div>

      <header className="relative z-10 border-b border-white/10 bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary shadow-lg shadow-primary/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">HireFlow AI</span>
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#industries" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Industries
            </a>
            <Link href="/login" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Button asChild>
              <Link href="/register">Get started</Link>
            </Button>
          </nav>
          <Button asChild className="md:hidden" size="sm">
            <Link href="/register">Get started</Link>
          </Button>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-6 pb-24 pt-20 md:pt-32">
        <motion.div
          className="mx-auto max-w-4xl text-center"
          initial="initial"
          animate="animate"
          transition={{ staggerChildren: 0.1 }}
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
            <Badge variant="secondary" className="mb-6 px-4 py-1.5 text-sm">
              Enterprise ATS · Powered by AI
            </Badge>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
          >
            Hire exceptional talent{" "}
            <span className="text-gradient">at enterprise scale</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl"
          >
            HireFlow AI combines intelligent candidate screening, collaborative
            pipeline management, and executive analytics — built for HR teams
            who demand precision, speed, and compliance.
          </motion.p>

          <motion.div
            variants={fadeUp}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
          >
            <Button size="lg" className="h-12 px-8 text-base shadow-lg shadow-primary/25" asChild>
              <Link href="/register">
                Start free trial
                <ArrowRight className="ml-1" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-8 text-base glass" asChild>
              <Link href="/login">Sign in to workspace</Link>
            </Button>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5 }}
          className="relative mx-auto mt-20 max-w-5xl"
        >
          <div className="glass-card overflow-hidden rounded-2xl border border-white/20 p-1 shadow-2xl shadow-primary/10">
            <div className="rounded-xl bg-gradient-to-br from-muted/50 to-muted/20 p-6 md:p-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {stats.map((stat, i) => (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.6 + i * 0.1 }}
                    className="glass-card rounded-xl p-5 text-center"
                  >
                    <p className="text-3xl font-bold text-gradient">{stat.value}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
                  </motion.div>
                ))}
              </div>
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                {["AI Score: 92/100", "Pipeline: 847 active", "Avg. hire: 18 days"].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 rounded-lg bg-background/60 px-4 py-3 text-sm"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      <section id="features" className="relative z-10 border-t border-border/50 bg-muted/20 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-2xl text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Everything your talent team needs
            </h2>
            <p className="mt-4 text-muted-foreground">
              From first application to signed offer — one platform, zero
              compromise on quality or compliance.
            </p>
          </motion.div>

          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="glass-card group rounded-xl p-6 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 transition-colors group-hover:bg-primary/15">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="industries" className="relative z-10 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex flex-col items-center text-center"
          >
            <Building2 className="mb-4 h-10 w-10 text-primary" />
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Built for every industry
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Configurable workflows and compliance templates tailored to your
              sector&apos;s hiring requirements.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              {industries.map((industry, i) => (
                <motion.div
                  key={industry}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Badge variant="outline" className="px-4 py-2 text-sm">
                    {industry}
                  </Badge>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="relative z-10 border-t border-border/50 py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-4xl px-6 text-center"
        >
          <div className="glass-card rounded-2xl p-10 md:p-16">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Ready to transform your hiring?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
              Join leading organisations using HireFlow AI to build world-class
              teams. Start your free trial today — no credit card required.
            </p>
            <Button size="lg" className="mt-8 h-12 px-10 text-base shadow-lg shadow-primary/25" asChild>
              <Link href="/register">
                Create your account
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </motion.div>
      </section>

      <footer className="relative z-10 border-t border-border/50 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            © {new Date().getFullYear()} HireFlow AI. All rights reserved.
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/login" className="hover:text-foreground">Sign in</Link>
            <Link href="/register" className="hover:text-foreground">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
