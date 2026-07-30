import { PrismaClient, PipelineStage, CandidateStage } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding HireFlow AI database...\n");

  // Clean existing data
  await prisma.auditLog.deleteMany();
  await prisma.apiUsage.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.stageHistory.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.candidateRating.deleteMany();
  await prisma.note.deleteMany();
  await prisma.application.deleteMany();
  await prisma.document.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.job.deleteMany();
  await prisma.emailTemplate.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organisation.deleteMany();

  const passwordHash = await hashPassword("Demo1234!");

  // ─── Organisation ──────────────────────────────────────────────────────────
  const org = await prisma.organisation.create({
    data: {
      name: "Meridian Healthcare Group",
      slug: "meridian-healthcare",
      industry: "Healthcare",
      size: "500-1000",
      website: "https://meridianhealthcare.example.com",
      description:
        "Leading healthcare provider across the UK with hospitals, clinics, and community services.",
      subscriptionPlan: "PROFESSIONAL",
      subscriptionStatus: "ACTIVE",
      timezone: "Europe/London",
    },
  });

  // ─── Users ─────────────────────────────────────────────────────────────────
  const owner = await prisma.user.create({
    data: {
      email: "sarah.chen@meridianhealthcare.example.com",
      firstName: "Sarah",
      lastName: "Chen",
      role: "OWNER",
      passwordHash,
      emailVerified: new Date(),
      organisationId: org.id,
    },
  });

  const hrAdmin = await prisma.user.create({
    data: {
      email: "james.wilson@meridianhealthcare.example.com",
      firstName: "James",
      lastName: "Wilson",
      role: "HR_ADMIN",
      passwordHash,
      emailVerified: new Date(),
      organisationId: org.id,
    },
  });

  const recruiter = await prisma.user.create({
    data: {
      email: "emma.thompson@meridianhealthcare.example.com",
      firstName: "Emma",
      lastName: "Thompson",
      role: "RECRUITER",
      passwordHash,
      emailVerified: new Date(),
      organisationId: org.id,
    },
  });

  const hiringManager = await prisma.user.create({
    data: {
      email: "david.patel@meridianhealthcare.example.com",
      firstName: "David",
      lastName: "Patel",
      role: "HIRING_MANAGER",
      passwordHash,
      emailVerified: new Date(),
      organisationId: org.id,
    },
  });

  // ─── Jobs (Multiple Industries) ────────────────────────────────────────────
  const jobs = await Promise.all([
    prisma.job.create({
      data: {
        title: "Registered Nurse - ICU",
        slug: "registered-nurse-icu",
        description:
          "We are seeking an experienced Registered Nurse to join our Intensive Care Unit at Meridian General Hospital. You will provide critical care to patients in a fast-paced environment, working alongside a multidisciplinary team.\n\nResponsibilities:\n- Monitor and assess critically ill patients\n- Administer medications and treatments\n- Collaborate with doctors and specialists\n- Maintain accurate patient records\n- Support families during difficult times\n\nRequirements:\n- NMC registration (active)\n- Minimum 2 years ICU experience\n- BLS and ACLS certification\n- Excellent communication skills",
        department: "Critical Care",
        industry: "Healthcare",
        status: "OPEN",
        employmentType: "FULL_TIME",
        workArrangement: "ON_SITE",
        location: "Manchester",
        country: "United Kingdom",
        salaryMin: 32000,
        salaryMax: 42000,
        salaryCurrency: "GBP",
        requiredQualifications: ["NMC Registration", "BLS Certification"],
        preferredQualifications: ["ACLS Certification", "Critical Care Course"],
        requiredSkills: ["Patient Assessment", "IV Therapy", "Ventilator Management"],
        preferredSkills: ["ECMO Experience", "Paediatric ICU"],
        experienceMin: 2,
        experienceMax: 10,
        headcount: 3,
        organisationId: org.id,
        createdById: recruiter.id,
        publishedAt: new Date(),
      },
    }),
    prisma.job.create({
      data: {
        title: "Warehouse Operations Manager",
        slug: "warehouse-operations-manager",
        description:
          "Lead our distribution centre operations for a major retail logistics network. Manage a team of 50+ warehouse staff across multiple shifts.\n\nKey Responsibilities:\n- Oversee daily warehouse operations and inventory management\n- Implement health & safety protocols\n- Optimise picking, packing, and dispatch processes\n- Manage KPIs including OTIF and pick accuracy\n- Lead continuous improvement initiatives",
        department: "Logistics",
        industry: "Retail & Logistics",
        status: "OPEN",
        employmentType: "FULL_TIME",
        workArrangement: "ON_SITE",
        location: "Birmingham",
        country: "United Kingdom",
        salaryMin: 38000,
        salaryMax: 48000,
        salaryCurrency: "GBP",
        requiredQualifications: ["IOSH Managing Safely", "Forklift License"],
        requiredSkills: ["Team Leadership", "WMS Systems", "Inventory Management"],
        preferredSkills: ["Lean Six Sigma", "SAP WM"],
        experienceMin: 5,
        headcount: 1,
        organisationId: org.id,
        createdById: recruiter.id,
        publishedAt: new Date(),
      },
    }),
    prisma.job.create({
      data: {
        title: "Senior Financial Analyst",
        slug: "senior-financial-analyst",
        description:
          "Join our finance team to provide strategic financial analysis and support business decision-making across our healthcare portfolio.\n\nRequirements:\n- ACA, ACCA, or CIMA qualified\n- 4+ years in financial analysis\n- Advanced Excel and financial modelling\n- Experience with ERP systems (SAP/Oracle)\n- Strong presentation skills",
        department: "Finance",
        industry: "Finance",
        status: "OPEN",
        employmentType: "FULL_TIME",
        workArrangement: "HYBRID",
        location: "London",
        country: "United Kingdom",
        salaryMin: 55000,
        salaryMax: 70000,
        salaryCurrency: "GBP",
        requiredQualifications: ["ACA", "ACCA", "CIMA"],
        requiredSkills: ["Financial Modelling", "Excel", "Budgeting", "Forecasting"],
        preferredSkills: ["Power BI", "SQL", "Healthcare Finance"],
        experienceMin: 4,
        headcount: 2,
        organisationId: org.id,
        createdById: hrAdmin.id,
        publishedAt: new Date(),
      },
    }),
    prisma.job.create({
      data: {
        title: "Electrician - Commercial Projects",
        slug: "electrician-commercial",
        description:
          "Experienced electrician required for commercial construction projects across the North West. Must hold valid ECS Gold Card.\n\nDuties:\n- Install and maintain electrical systems\n- Read and interpret technical drawings\n- Ensure compliance with BS 7671\n- Work on new build and refurbishment projects",
        department: "Facilities",
        industry: "Construction",
        status: "OPEN",
        employmentType: "FULL_TIME",
        workArrangement: "ON_SITE",
        location: "Liverpool",
        country: "United Kingdom",
        salaryMin: 35000,
        salaryMax: 45000,
        salaryCurrency: "GBP",
        requiredQualifications: ["ECS Gold Card", "Level 3 Electrical Installation"],
        requiredSkills: ["Commercial Wiring", "Testing & Inspection", "BS 7671"],
        preferredSkills: ["Solar PV Installation", "EV Charging Points"],
        experienceMin: 3,
        headcount: 2,
        organisationId: org.id,
        createdById: recruiter.id,
        publishedAt: new Date(),
      },
    }),
    prisma.job.create({
      data: {
        title: "Primary School Teacher",
        slug: "primary-school-teacher",
        description:
          "Inspiring primary school teacher needed for our academy trust. QTS required with experience in Key Stage 2.\n\nRequirements:\n- Qualified Teacher Status (QTS)\n- Enhanced DBS check\n- Safeguarding training (Level 2)\n- Experience with national curriculum\n- Strong classroom management",
        department: "Education",
        industry: "Education",
        status: "OPEN",
        employmentType: "FULL_TIME",
        workArrangement: "ON_SITE",
        location: "Leeds",
        country: "United Kingdom",
        salaryMin: 30000,
        salaryMax: 42000,
        salaryCurrency: "GBP",
        requiredQualifications: ["QTS", "Enhanced DBS", "Safeguarding Level 2"],
        requiredSkills: ["Lesson Planning", "Classroom Management", "Assessment"],
        preferredSkills: ["SEND Experience", "Phonics Training"],
        experienceMin: 2,
        headcount: 1,
        organisationId: org.id,
        createdById: hrAdmin.id,
        publishedAt: new Date(),
      },
    }),
  ]);

  // ─── Candidates (Diverse Profiles) ─────────────────────────────────────────
  const candidatesData = [
    {
      firstName: "Amelia",
      lastName: "Rodriguez",
      email: "amelia.rodriguez@email.example.com",
      phone: "+44 7700 900123",
      city: "Manchester",
      skills: ["Patient Assessment", "IV Therapy", "Ventilator Management", "ECMO", "Critical Care"],
      languages: ["English", "Spanish"],
      certifications: ["NMC Registration", "BLS", "ACLS", "Critical Care Course"],
      summary: "Dedicated ICU nurse with 6 years of critical care experience across major NHS trusts.",
      employmentHistory: [
        { company: "Royal Manchester Hospital", title: "ICU Staff Nurse", startDate: "2019", endDate: "Present", current: true },
        { company: "Salford Royal NHS", title: "Staff Nurse", startDate: "2017", endDate: "2019" },
      ],
      education: [{ institution: "University of Manchester", degree: "BSc Adult Nursing", endDate: "2017" }],
    },
    {
      firstName: "Michael",
      lastName: "O'Brien",
      email: "michael.obrien@email.example.com",
      phone: "+44 7700 900456",
      city: "Birmingham",
      skills: ["Team Leadership", "WMS Systems", "Inventory Management", "Lean Six Sigma", "Health & Safety"],
      languages: ["English"],
      certifications: ["IOSH Managing Safely", "Forklift License", "Lean Six Sigma Green Belt"],
      summary: "Results-driven warehouse manager with 8 years leading large-scale distribution operations.",
      employmentHistory: [
        { company: "DHL Supply Chain", title: "Warehouse Manager", startDate: "2018", endDate: "Present", current: true },
        { company: "Amazon Fulfilment", title: "Shift Supervisor", startDate: "2015", endDate: "2018" },
      ],
      education: [{ institution: "Birmingham City University", degree: "BSc Logistics Management", endDate: "2015" }],
    },
    {
      firstName: "Priya",
      lastName: "Sharma",
      email: "priya.sharma@email.example.com",
      phone: "+44 7700 900789",
      city: "London",
      skills: ["Financial Modelling", "Excel", "Budgeting", "Forecasting", "Power BI", "SQL"],
      languages: ["English", "Hindi", "Gujarati"],
      certifications: ["ACCA Qualified", "CFA Level 2"],
      summary: "ACCA-qualified financial analyst specialising in healthcare sector financial planning.",
      employmentHistory: [
        { company: "Bupa UK", title: "Senior Financial Analyst", startDate: "2020", endDate: "Present", current: true },
        { company: "Deloitte", title: "Audit Associate", startDate: "2017", endDate: "2020" },
      ],
      education: [{ institution: "London School of Economics", degree: "MSc Accounting & Finance", endDate: "2017" }],
    },
    {
      firstName: "Thomas",
      lastName: "Williams",
      email: "thomas.williams@email.example.com",
      phone: "+44 7700 900321",
      city: "Liverpool",
      skills: ["Commercial Wiring", "Testing & Inspection", "BS 7671", "Solar PV", "EV Charging"],
      languages: ["English", "Welsh"],
      licences: ["ECS Gold Card", "Full UK Driving License"],
      certifications: ["Level 3 Electrical Installation", "18th Edition Wiring Regulations"],
      summary: "Fully qualified commercial electrician with 5 years experience on large construction projects.",
      employmentHistory: [
        { company: "Balfour Beatty", title: "Electrician", startDate: "2019", endDate: "Present", current: true },
        { company: "Local Electrical Services", title: "Apprentice Electrician", startDate: "2016", endDate: "2019" },
      ],
      education: [{ institution: "Liverpool College", degree: "Level 3 Electrical Installation", endDate: "2019" }],
    },
    {
      firstName: "Charlotte",
      lastName: "Evans",
      email: "charlotte.evans@email.example.com",
      phone: "+44 7700 900654",
      city: "Leeds",
      skills: ["Lesson Planning", "Classroom Management", "Assessment", "Phonics", "SEND Support"],
      languages: ["English", "French"],
      certifications: ["QTS", "Safeguarding Level 2", "Phonics Phase Training"],
      summary: "Passionate Key Stage 2 teacher with 4 years experience in outstanding-rated primary schools.",
      employmentHistory: [
        { company: "Leeds Primary Academy", title: "Class Teacher (KS2)", startDate: "2020", endDate: "Present", current: true },
        { company: "Bradford Teaching School", title: "NQT", startDate: "2019", endDate: "2020" },
      ],
      education: [{ institution: "University of Leeds", degree: "BA Primary Education with QTS", endDate: "2019" }],
    },
    {
      firstName: "Daniel",
      lastName: "Kowalski",
      email: "daniel.kowalski@email.example.com",
      phone: "+44 7700 900987",
      city: "Manchester",
      skills: ["Patient Care", "Medication Administration", "Wound Care", "Teamwork"],
      languages: ["English", "Polish"],
      certifications: ["NMC Registration", "BLS"],
      summary: "General ward nurse looking to transition into critical care. 3 years nursing experience.",
      employmentHistory: [
        { company: "Wythenshawe Hospital", title: "Staff Nurse", startDate: "2021", endDate: "Present", current: true },
      ],
      education: [{ institution: "Manchester Metropolitan University", degree: "BSc Nursing", endDate: "2021" }],
    },
    {
      firstName: "Fatima",
      lastName: "Hassan",
      email: "fatima.hassan@email.example.com",
      phone: "+44 7700 900111",
      city: "London",
      skills: ["Customer Service", "Team Management", "Stock Control", "POS Systems"],
      languages: ["English", "Arabic", "Somali"],
      summary: "Retail supervisor with strong leadership skills seeking warehouse management role.",
      employmentHistory: [
        { company: "Tesco", title: "Department Manager", startDate: "2018", endDate: "Present", current: true },
      ],
      education: [{ institution: "City & Guilds", degree: "NVQ Level 3 Retail Management", endDate: "2018" }],
    },
    {
      firstName: "Robert",
      lastName: "Clarke",
      email: "robert.clarke@email.example.com",
      phone: "+44 7700 900222",
      city: "London",
      skills: ["Audit", "Tax", "Financial Reporting", "Excel", "SAP"],
      languages: ["English"],
      certifications: ["ACA Qualified"],
      summary: "Chartered accountant with Big 4 background and 6 years post-qualification experience.",
      employmentHistory: [
        { company: "PwC", title: "Senior Associate", startDate: "2018", endDate: "Present", current: true },
      ],
      education: [{ institution: "University of Bristol", degree: "BSc Economics", endDate: "2016" }],
    },
  ];

  const candidates = await Promise.all(
    candidatesData.map((data, index) => {
      const stages: CandidateStage[] = [
        "INTERVIEW",
        "SCREENING",
        "OFFER",
        "APPLIED",
        "INTERVIEW",
        "APPLIED",
        "SCREENING",
        "HIRED",
      ];
      const sources = [
        "LinkedIn",
        "Indeed",
        "Referral",
        "Careers page",
        "Recruitment agency",
        "LinkedIn",
        "Indeed",
        "Referral",
      ];
      const appliedRoles = [
        "Registered Nurse - ICU",
        "Warehouse Manager",
        "Financial Analyst",
        "Electrician",
        "Primary School Teacher",
        "Registered Nurse - ICU",
        "Financial Analyst",
        "Warehouse Manager",
      ];
      const currentJob =
        data.employmentHistory.find((e) => e.current) ?? data.employmentHistory[0];

      return prisma.candidate.create({
        data: {
          ...data,
          organisationId: org.id,
          createdById: recruiter.id,
          employmentHistory: data.employmentHistory,
          education: data.education,
          currentStage: stages[index] ?? "APPLIED",
          appliedRole: appliedRoles[index] ?? jobs[0].title,
          source: sources[index] ?? "Other",
          currentJobTitle: currentJob?.title,
          company: currentJob?.company,
          yearsOfExperience: [6, 8, 4, 5, 4, 3, 4, 6][index] ?? 3,
          employmentType: "FULL_TIME",
        },
      });
    })
  );

  // ─── Applications with AI Scores ───────────────────────────────────────────
  const applicationMappings = [
    { candidate: 0, job: 0, stage: "INTERVIEW" as PipelineStage, aiScore: 92 },
    { candidate: 1, job: 1, stage: "SHORTLISTED" as PipelineStage, aiScore: 88 },
    { candidate: 2, job: 2, stage: "FINAL_INTERVIEW" as PipelineStage, aiScore: 85 },
    { candidate: 3, job: 3, stage: "SCREENING" as PipelineStage, aiScore: 90 },
    { candidate: 4, job: 4, stage: "INTERVIEW" as PipelineStage, aiScore: 87 },
    { candidate: 5, job: 0, stage: "APPLIED" as PipelineStage, aiScore: 62 },
    { candidate: 6, job: 1, stage: "APPLIED" as PipelineStage, aiScore: 45 },
    { candidate: 7, job: 2, stage: "SCREENING" as PipelineStage, aiScore: 78 },
    { candidate: 0, job: 2, stage: "REJECTED" as PipelineStage, aiScore: 35 },
    { candidate: 2, job: 0, stage: "REJECTED" as PipelineStage, aiScore: 28 },
  ];

  const aiAnalysisSample = {
    summary: "Strong candidate with relevant experience and qualifications.",
    strengths: ["Relevant industry experience", "Required certifications held", "Strong skill match"],
    weaknesses: ["Limited leadership experience"],
    transferableSkills: ["Communication", "Problem solving"],
    missingQualifications: [],
    missingCertifications: [],
    careerProgression: "Steady career progression with increasing responsibility.",
    employmentGaps: "No significant employment gaps identified.",
    salaryFit: "Salary expectations align with role budget.",
    experienceMatch: { score: 85, explanation: "Meets minimum experience requirements." },
    skillsMatch: { score: 88, explanation: "Strong alignment with required skills." },
    interviewReadiness: 82,
    recommendation: "Recommend proceeding to interview stage.",
    insights: ["Candidate exceeds core requirements", "Strong cultural fit indicators"],
  };

  for (const mapping of applicationMappings) {
    await prisma.application.create({
      data: {
        candidateId: candidates[mapping.candidate].id,
        jobId: jobs[mapping.job].id,
        organisationId: org.id,
        stage: mapping.stage,
        aiScore: mapping.aiScore,
        aiAnalysis: aiAnalysisSample,
        status: mapping.stage === "REJECTED" ? "REJECTED" : mapping.stage === "HIRED" ? "HIRED" : "ACTIVE",
        rejectedAt: mapping.stage === "REJECTED" ? new Date() : undefined,
      },
    });
  }

  // ─── Interviews ────────────────────────────────────────────────────────────
  const icuApplication = await prisma.application.findFirst({
    where: { candidateId: candidates[0].id, jobId: jobs[0].id },
  });

  if (icuApplication) {
    await prisma.interview.create({
      data: {
        applicationId: icuApplication.id,
        title: "ICU Panel Interview",
        type: "PANEL",
        status: "SCHEDULED",
        scheduledAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        duration: 60,
        location: "Meridian General Hospital, Room 4B",
        assigneeId: hiringManager.id,
        createdById: recruiter.id,
      },
    });
  }

  // ─── Notes ─────────────────────────────────────────────────────────────────
  await prisma.note.create({
    data: {
      content: "Excellent ICU background. @david.patel please review for panel interview.",
      mentions: [hiringManager.id],
      candidateId: candidates[0].id,
      authorId: recruiter.id,
    },
  });

  // ─── Notifications ─────────────────────────────────────────────────────────
  await prisma.notification.create({
    data: {
      userId: recruiter.id,
      organisationId: org.id,
      type: "APPLICATION_RECEIVED",
      title: "New Application",
      message: "Daniel Kowalski applied for Registered Nurse - ICU",
      link: "/candidates",
    },
  });

  // ─── Audit Logs ──────────────────────────────────────────────────────────────
  await prisma.auditLog.create({
    data: {
      organisationId: org.id,
      userId: owner.id,
      action: "CREATE",
      entity: "Organisation",
      entityId: org.id,
    },
  });

  console.log("✅ Seed completed successfully!\n");
  console.log("Demo credentials:");
  console.log("  Email: sarah.chen@meridianhealthcare.example.com");
  console.log("  Password: Demo1234!");
  console.log("\nOther users: james.wilson, emma.thompson, david.patel @meridianhealthcare.example.com");
  console.log(`\nCreated:`);
  console.log(`  - 1 organisation (${org.name})`);
  console.log(`  - 4 users`);
  console.log(`  - ${jobs.length} jobs`);
  console.log(`  - ${candidates.length} candidates`);
  console.log(`  - ${applicationMappings.length} applications`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
