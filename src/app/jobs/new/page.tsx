"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { jobSchema, type JobInput } from "@/lib/validations";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function NewJobPage() {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<JobInput>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: "",
      description: "",
      department: "",
      industry: "",
      employmentType: "FULL_TIME",
      workArrangement: "HYBRID",
      location: "",
      country: "GB",
      salaryCurrency: "GBP",
      requiredQualifications: [],
      preferredQualifications: [],
      requiredSkills: [],
      preferredSkills: [],
      benefits: [],
      headcount: 1,
    },
  });

  const mutation = useMutation({
    mutationFn: (data: JobInput) =>
      apiFetch<{ job: { id: string } }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (result) => {
      toast({ title: "Job created", description: "Your job posting is ready.", variant: "success" });
      router.push(`/jobs/${result.job.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create job", description: err.message, variant: "destructive" });
    },
  });

  function onSubmit(data: JobInput) {
    mutation.mutate(data);
  }

  function handleSkillsField(
    field: "requiredSkills" | "preferredSkills" | "benefits",
    value: string
  ) {
    setValue(
      field,
      value.split(",").map((s) => s.trim()).filter(Boolean)
    );
  }

  return (
    <DashboardShell title="Create Job">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Create job</h1>
          <p className="mt-1 text-muted-foreground">
            Fill in the details to publish a new role
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Basic information</CardTitle>
              <CardDescription>Core details about the position</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Job title *</Label>
                <Input
                  id="title"
                  placeholder="Senior Software Engineer"
                  className={cn(errors.title && "border-destructive")}
                  {...register("title")}
                />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  rows={6}
                  placeholder="Describe the role, responsibilities, and team..."
                  className={cn(errors.description && "border-destructive")}
                  {...register("description")}
                />
                {errors.description && (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input id="department" placeholder="Engineering" {...register("department")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input id="industry" placeholder="Technology" {...register("industry")} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Employment details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Employment type *</Label>
                  <Select
                    value={watch("employmentType")}
                    onValueChange={(v) =>
                      setValue("employmentType", v as JobInput["employmentType"])
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FULL_TIME">Full time</SelectItem>
                      <SelectItem value="PART_TIME">Part time</SelectItem>
                      <SelectItem value="CONTRACT">Contract</SelectItem>
                      <SelectItem value="TEMPORARY">Temporary</SelectItem>
                      <SelectItem value="INTERNSHIP">Internship</SelectItem>
                      <SelectItem value="FREELANCE">Freelance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Work arrangement *</Label>
                  <Select
                    value={watch("workArrangement")}
                    onValueChange={(v) =>
                      setValue("workArrangement", v as JobInput["workArrangement"])
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="REMOTE">Remote</SelectItem>
                      <SelectItem value="HYBRID">Hybrid</SelectItem>
                      <SelectItem value="ON_SITE">On site</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input id="location" placeholder="London, UK" {...register("location")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country</Label>
                  <Input id="country" placeholder="GB" {...register("country")} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="salaryMin">Salary min</Label>
                  <Input
                    id="salaryMin"
                    type="number"
                    placeholder="40000"
                    {...register("salaryMin", { valueAsNumber: true })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salaryMax">Salary max</Label>
                  <Input
                    id="salaryMax"
                    type="number"
                    placeholder="60000"
                    {...register("salaryMax", { valueAsNumber: true })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="headcount">Headcount</Label>
                  <Input
                    id="headcount"
                    type="number"
                    min={1}
                    {...register("headcount", { valueAsNumber: true })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-white/20 dark:border-gray-700/30">
            <CardHeader>
              <CardTitle>Requirements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="experienceMin">Min experience (years)</Label>
                  <Input
                    id="experienceMin"
                    type="number"
                    min={0}
                    {...register("experienceMin", { valueAsNumber: true })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="experienceMax">Max experience (years)</Label>
                  <Input
                    id="experienceMax"
                    type="number"
                    min={0}
                    {...register("experienceMax", { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="requiredSkills">Required skills (comma-separated)</Label>
                <Input
                  id="requiredSkills"
                  placeholder="React, TypeScript, Node.js"
                  onChange={(e) => handleSkillsField("requiredSkills", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="preferredSkills">Preferred skills (comma-separated)</Label>
                <Input
                  id="preferredSkills"
                  placeholder="AWS, GraphQL"
                  onChange={(e) => handleSkillsField("preferredSkills", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="benefits">Benefits (comma-separated)</Label>
                <Input
                  id="benefits"
                  placeholder="Private healthcare, Pension, Remote allowance"
                  onChange={(e) => handleSkillsField("benefits", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Creating...
                </>
              ) : (
                "Create job"
              )}
            </Button>
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
