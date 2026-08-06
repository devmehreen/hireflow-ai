"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
import {
  commaSeparated,
  formatDateForInput,
  JOB_FORM_CREATE_DEFAULTS,
  optionalNumber,
} from "@/features/jobs/job-form-values";
import { cn, pipelineStageLabel } from "@/lib/utils";

const JOB_STATUS_OPTIONS = [
  "DRAFT",
  "OPEN",
  "PAUSED",
  "CLOSED",
  "ARCHIVED",
] as const;

interface JobFormProps {
  defaultValues?: JobInput;
  initialClosingDate?: string | Date | null;
  initialStatus?: string;
  onSubmit: (
    data: JobInput,
    meta?: { status?: string; closingDateInput?: string }
  ) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  showStatus?: boolean;
}

export function JobForm({
  defaultValues,
  initialClosingDate,
  initialStatus,
  onSubmit,
  onCancel,
  submitLabel = "Save job",
  showStatus = false,
}: JobFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [status, setStatus] = useState(initialStatus ?? "DRAFT");
  const [closingDateInput, setClosingDateInput] = useState(
    formatDateForInput(initialClosingDate)
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<JobInput>({
    resolver: zodResolver(jobSchema),
    defaultValues: defaultValues ?? JOB_FORM_CREATE_DEFAULTS,
  });

  useEffect(() => {
    if (!defaultValues) return;
    reset(defaultValues);
    setClosingDateInput(formatDateForInput(initialClosingDate));
    if (initialStatus) {
      setStatus(initialStatus);
    }
  }, [defaultValues, initialClosingDate, initialStatus, reset]);

  const requiredSkills = watch("requiredSkills") ?? [];
  const preferredSkills = watch("preferredSkills") ?? [];
  const benefits = watch("benefits") ?? [];

  function handleSkillsField(
    field: "requiredSkills" | "preferredSkills" | "benefits",
    value: string
  ) {
    setValue(
      field,
      value.split(",").map((item) => item.trim()).filter(Boolean),
      { shouldDirty: true }
    );
  }

  async function handleFormSubmit(data: JobInput) {
    setServerError(null);
    try {
      await onSubmit(data, {
        status: showStatus ? status : undefined,
        closingDateInput,
      });
    } catch (error) {
      setServerError(
        error instanceof Error ? error.message : "Failed to save job."
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {serverError ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {serverError}
        </p>
      ) : null}

      <Card className="surface-card">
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
            {errors.title ? (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            ) : null}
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
            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : null}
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

          {showStatus ? (
            <div className="space-y-2">
              <Label>Job status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {pipelineStageLabel(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="surface-card">
        <CardHeader>
          <CardTitle>Employment details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Employment type *</Label>
              <Select
                value={watch("employmentType")}
                onValueChange={(value) =>
                  setValue("employmentType", value as JobInput["employmentType"])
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
                onValueChange={(value) =>
                  setValue(
                    "workArrangement",
                    value as JobInput["workArrangement"]
                  )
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
                {...register("salaryMin", { setValueAs: optionalNumber })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salaryMax">Salary max</Label>
              <Input
                id="salaryMax"
                type="number"
                placeholder="60000"
                {...register("salaryMax", { setValueAs: optionalNumber })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="headcount">Headcount</Label>
              <Input
                id="headcount"
                type="number"
                min={1}
                {...register("headcount", {
                  setValueAs: (value) => optionalNumber(value) ?? 1,
                })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="closingDate">Expected hire date</Label>
            <Input
              id="closingDate"
              type="date"
              value={closingDateInput}
              onChange={(event) => setClosingDateInput(event.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="surface-card">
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
                {...register("experienceMin", { setValueAs: optionalNumber })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="experienceMax">Max experience (years)</Label>
              <Input
                id="experienceMax"
                type="number"
                min={0}
                {...register("experienceMax", { setValueAs: optionalNumber })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="requiredSkills">Required skills (comma-separated)</Label>
            <Input
              id="requiredSkills"
              placeholder="React, TypeScript, Node.js"
              value={commaSeparated(requiredSkills)}
              onChange={(event) =>
                handleSkillsField("requiredSkills", event.target.value)
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="preferredSkills">Preferred skills (comma-separated)</Label>
            <Input
              id="preferredSkills"
              placeholder="AWS, GraphQL"
              value={commaSeparated(preferredSkills)}
              onChange={(event) =>
                handleSkillsField("preferredSkills", event.target.value)
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="benefits">Benefits (comma-separated)</Label>
            <Input
              id="benefits"
              placeholder="Private healthcare, Pension, Remote allowance"
              value={commaSeparated(benefits)}
              onChange={(event) => handleSkillsField("benefits", event.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" />
              Saving...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
