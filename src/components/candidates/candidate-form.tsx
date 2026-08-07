"use client";

import { useRef, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Upload } from "lucide-react";
import { SkillsInput } from "@/components/candidates/skills-input";
import {
  AiFilledFieldHint,
  CandidateCvAiPanel,
} from "@/components/candidates/candidate-cv-ai-panel";
import { JobSelector } from "@/components/jobs/job-selector";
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
  candidateCreateSchema,
  type CandidateCreateInput,
} from "@/lib/validations";
import { CANDIDATE_SOURCES, CANDIDATE_STAGES } from "@/features/candidates/types";
import { pipelineStageLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api/client";
import { validateCvFile } from "@/lib/files/validation";
import {
  shouldBlockCandidateFormSubmit,
  shouldReleaseCandidateFormSubmitLock,
} from "@/features/candidates/candidate-form-submission";

interface CandidateFormProps {
  defaultValues?: Partial<CandidateCreateInput>;
  onSubmit: (data: CandidateCreateInput, cvFile?: File) => Promise<void>;
  submitLabel?: string;
  showCvUpload?: boolean;
  enableAiCvAnalysis?: boolean;
  showJobSelector?: boolean;
  showStageField?: boolean;
  preferredJobId?: string | null;
}

export function CandidateForm({
  defaultValues,
  onSubmit,
  submitLabel = "Save candidate",
  showCvUpload = true,
  enableAiCvAnalysis = false,
  showJobSelector = false,
  showStageField = false,
  preferredJobId,
}: CandidateFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [aiFilledFields, setAiFilledFields] = useState<string[]>([]);
  const submittingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CandidateCreateInput>({
    resolver: zodResolver(candidateCreateSchema),
    defaultValues: {
      fullName: "",
      email: "",
      currentStage: "APPLIED",
      phone: "",
      location: "",
      currentJobTitle: "",
      company: "",
      employmentType: "",
      salaryExpectation: "",
      skills: [],
      summary: "",
      recruiterNotes: "",
      source: undefined,
      ...defaultValues,
    },
  });

  async function handleFormSubmit(data: CandidateCreateInput) {
    if (shouldBlockCandidateFormSubmit(submittingRef.current)) return;
    submittingRef.current = true;
    setServerError(null);

    let succeeded = false;

    try {
      if (cvFile) {
        const validation = validateCvFile({
          size: cvFile.size,
          type: cvFile.type,
          name: cvFile.name,
        });
        if (!validation.valid) {
          setServerError(validation.error ?? "Invalid CV file.");
          return;
        }
      }

      await onSubmit(data, cvFile ?? undefined);
      succeeded = true;
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details === "object") {
        let hasFieldErrors = false;
        for (const [field, msgs] of Object.entries(
          err.details as Record<string, string[]>
        )) {
          if (Array.isArray(msgs) && msgs[0]) {
            setError(field as keyof CandidateCreateInput, { message: msgs[0] });
            hasFieldErrors = true;
          }
        }
        if (!hasFieldErrors) {
          setServerError(err.message);
        }
      } else {
        setServerError(
          err instanceof Error ? err.message : "Something went wrong. Please try again."
        );
      }
    } finally {
      if (shouldReleaseCandidateFormSubmitLock(succeeded)) {
        submittingRef.current = false;
      }
    }
  }

  const disabled = isSubmitting || submittingRef.current;

  function handleAiApply(
    values: Partial<CandidateCreateInput>,
    meta: { filledCount: number; filledFields: string[] }
  ) {
    for (const [key, value] of Object.entries(values) as Array<
      [keyof CandidateCreateInput, CandidateCreateInput[keyof CandidateCreateInput]]
    >) {
      setValue(key, value as never, { shouldDirty: true, shouldValidate: true });
    }
    setAiFilledFields((prev) => [...new Set([...prev, ...meta.filledFields])]);
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="fullName">Full name *</Label>
          <Input
            id="fullName"
            autoComplete="name"
            disabled={disabled}
            className={cn(errors.fullName && "border-destructive")}
            {...register("fullName")}
          />
          {errors.fullName && (
            <p className="text-xs text-destructive">{errors.fullName.message}</p>
          )}
          <AiFilledFieldHint field="fullName" filledFields={aiFilledFields} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email address *</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            disabled={disabled}
            className={cn(errors.email && "border-destructive")}
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email.message}</p>
          )}
          <AiFilledFieldHint field="email" filledFields={aiFilledFields} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            disabled={disabled}
            {...register("phone")}
          />
        </div>

        {showJobSelector ? (
          <Controller
            name="jobId"
            control={control}
            render={({ field }) => (
              <JobSelector
                value={field.value || undefined}
                onValueChange={field.onChange}
                disabled={disabled}
                preferredJobId={preferredJobId}
              />
            )}
          />
        ) : null}

        {showStageField ? (
          <div className="space-y-2">
            <Label htmlFor="currentStage">Current stage *</Label>
            <Controller
              name="currentStage"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={disabled}
                >
                  <SelectTrigger id="currentStage">
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {CANDIDATE_STAGES.map((stage) => (
                      <SelectItem key={stage} value={stage}>
                        {pipelineStageLabel(stage)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input id="location" disabled={disabled} {...register("location")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="currentJobTitle">Current job title</Label>
          <Input id="currentJobTitle" disabled={disabled} {...register("currentJobTitle")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="company">Company</Label>
          <Input id="company" disabled={disabled} {...register("company")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="employmentType">Employment type</Label>
          <Input id="employmentType" placeholder="e.g. Full-time" disabled={disabled} {...register("employmentType")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="salaryExpectation">Salary expectation</Label>
          <Input id="salaryExpectation" placeholder="e.g. £45,000" disabled={disabled} {...register("salaryExpectation")} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="yearsOfExperience">Years of experience</Label>
          <Input
            id="yearsOfExperience"
            type="number"
            min={0}
            max={60}
            disabled={disabled}
            {...register("yearsOfExperience")}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="source">Source</Label>
          <Controller
            name="source"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value ?? ""}
                onValueChange={field.onChange}
                disabled={disabled}
              >
                <SelectTrigger id="source">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  {CANDIDATE_SOURCES.map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      <Controller
        name="skills"
        control={control}
        render={({ field }) => (
          <SkillsInput
            value={field.value ?? []}
            onChange={field.onChange}
            disabled={disabled}
          />
        )}
      />

      <div className="space-y-2">
        <Label htmlFor="summary">Professional summary</Label>
        <Textarea
          id="summary"
          rows={4}
          disabled={disabled}
          {...register("summary")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="recruiterNotes">Recruiter notes</Label>
        <Textarea
          id="recruiterNotes"
          rows={3}
          disabled={disabled}
          {...register("recruiterNotes")}
        />
      </div>

      {showCvUpload && (
        <div className="space-y-2">
          <Label>CV upload</Label>
          <div
            className={cn(
              "surface-card flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
              cvFile ? "border-emerald/40 bg-emerald/5" : "border-border hover:border-primary/40"
            )}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
          >
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {cvFile ? cvFile.name : "Click to upload PDF or Word document"}
            </p>
            <p className="text-xs text-muted-foreground">Max 10 MB · PDF, DOC, DOCX</p>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                setCvFile(e.target.files?.[0] ?? null);
                setAiFilledFields([]);
                setValue("yearsOfExperience", undefined, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              disabled={disabled}
            />
          </div>

          {enableAiCvAnalysis && (
            <CandidateCvAiPanel
              cvFile={cvFile}
              disabled={disabled}
              getFormValues={getValues}
              onApply={handleAiApply}
            />
          )}
        </div>
      )}

      <Button type="submit" disabled={disabled} className="w-full sm:w-auto">
        {disabled ? (
          <>
            <Loader2 className="animate-spin" />
            Saving…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
