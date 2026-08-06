import { CV_ANALYSIS_JSON_SCHEMA } from "@/lib/ai/cv-analysis-schema";

import {

  GeminiError,

  generateGeminiStructuredJson,

} from "@/lib/ai/gemini-shared";

import { attachResolvedYearsToCvAnalysis } from "@/features/candidates/years-of-experience";

import {

  cvAnalysisResultSchema,

  type CvAnalysisResult,

} from "@/lib/validations/cv-analysis";



export class CvAnalysisError extends GeminiError {

  constructor(code: string, message: string) {

    super(code, message);

    this.name = "CvAnalysisError";

  }

}



const SYSTEM_PROMPT = `You are a CV parser for HireFlow AI, an applicant tracking system.



Extract ONLY information explicitly stated in the CV text.

Rules:

- Use null for missing string fields and [] for missing arrays.

- Never invent facts not present in the CV.

- Do not infer salary expectation — always return null for salaryExpectation.

- Do not invent a candidate source — always return null for source.

- Leave appliedRole null unless the CV explicitly states a role the candidate is applying for.

- Normalise skill names (consistent casing, no duplicates).

- Keep professionalSummary concise and factual (max 500 words).

- yearsOfExperience: always return null. Total professional experience is computed server-side from explicit CV wording and dated employment history across any profession.

- Extract complete employmentHistory with startDate and endDate whenever present. Use "Present" for current roles.

- Do not count education, certifications, age, or project timelines as yearsOfExperience.

- For currentJobTitle and company, use the most recent/current employment entry when clearly indicated.



Return JSON with exactly these keys:

fullName, email, phone, location, currentJobTitle, company, appliedRole, employmentType, salaryExpectation, yearsOfExperience, source, skills, professionalSummary, education, employmentHistory, certifications, projects, languages



education items: { institution, degree?, field?, startDate?, endDate?, grade? }

employmentHistory items: { company, title, startDate?, endDate?, current?, description?, location? }

projects items: { name, description?, technologies? }`;



function validateCvAnalysisResult(

  parsed: unknown,

  cvText: string

): CvAnalysisResult {

  const validated = cvAnalysisResultSchema.safeParse(parsed);

  if (!validated.success) {

    if (process.env.NODE_ENV === "development") {

      console.error(

        "CV analysis schema validation failed:",

        validated.error.flatten()

      );

    }

    throw new CvAnalysisError(

      "AI_RESPONSE_INVALID",

      "AI returned an invalid response. Please try again."

    );

  }



  return attachResolvedYearsToCvAnalysis(validated.data, cvText) as CvAnalysisResult;

}



export async function analyseCvText(

  cvText: string,

  organisationId: string

): Promise<CvAnalysisResult> {

  const truncatedText = cvText.slice(0, 120_000);



  try {

    return await generateGeminiStructuredJson({

      organisationId,

      usageEndpoint: "cv-analysis",

      context: "CV analysis",

      systemInstruction: SYSTEM_PROMPT,

      userContent: `Extract structured candidate details from this CV:\n\n${truncatedText}`,

      responseJsonSchema: CV_ANALYSIS_JSON_SCHEMA,

      validate: (parsed) => validateCvAnalysisResult(parsed, truncatedText),

    });

  } catch (error) {

    if (error instanceof GeminiError) {

      throw new CvAnalysisError(error.code, error.message);

    }

    throw error;

  }

}

