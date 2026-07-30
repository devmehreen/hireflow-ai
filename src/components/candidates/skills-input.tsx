"use client";

import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SkillsInputProps {
  value: string[];
  onChange: (skills: string[]) => void;
  disabled?: boolean;
  id?: string;
  label?: string;
  error?: string;
}

export function SkillsInput({
  value,
  onChange,
  disabled,
  id = "skills",
  label = "Skills",
  error,
}: SkillsInputProps) {
  const [input, setInput] = useState("");

  function addSkill(raw: string) {
    const skill = raw.trim();
    if (!skill) return;
    const normalised = skill.replace(/,+$/, "");
    if (!normalised) return;
    if (value.some((s) => s.toLowerCase() === normalised.toLowerCase())) {
      setInput("");
      return;
    }
    onChange([...value, normalised]);
    setInput("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkill(input);
    } else if (e.key === "Backspace" && !input && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  function removeSkill(skill: string) {
    onChange(value.filter((s) => s !== skill));
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => addSkill(input)}
        placeholder="Type a skill and press Enter"
        disabled={disabled}
        className={cn(error && "border-destructive")}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {value.map((skill) => (
            <Badge key={skill} variant="secondary" className="gap-1 pr-1">
              {skill}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="rounded-full p-0.5 hover:bg-muted"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
