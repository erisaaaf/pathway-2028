/**
 * Initial development profile from the project brief. This is CONFIGURATION offered as a
 * one-time prefill during onboarding — never application logic. Every value is editable
 * afterwards, and other users start from an empty profile.
 */
export const INITIAL_PROFILE = {
  profile: {
    citizenship_codes: ["XK"],
    residence_country: "XK",
    education_country: "XK",
    education_level: "secondary",
    school_program: "IT program",
    current_grade: 11,
    expected_graduation: "2028-06-30",
    target_intake: "fall",
    target_year: 2028,
    skills: ["Python", "HTML", "CSS", "Web development", "AI/ML", "Teaching programming"],
  },
  preferences: {
    preferred_study_language: "en",
    preferred_university_countries: ["AT", "DE", "CH", "CA", "SI"],
    excluded_university_countries: ["US"],
    preferred_fields: ["computer_science", "computer_engineering", "aerospace_engineering", "artificial_intelligence", "cybersecurity", "data_science"],
    funding_priority: "full_ride_first",
    include_partial_funding: true,
    timezone: "Europe/Pristina",
  },
  language: { language_code: "en", proficiency_framework: "TOEFL_IBT", status: "planned" },
  combinations: [
    { kind: "major_minor", primary_field: "computer_science", secondary_field: "aerospace_engineering", priority: 1 },
    { kind: "major_minor", primary_field: "aerospace_engineering", secondary_field: "computer_science", priority: 2 },
    { kind: "major_minor", primary_field: "computer_engineering", secondary_field: "artificial_intelligence", priority: 3 },
    { kind: "double_major", primary_field: "computer_science", secondary_field: "aerospace_engineering", priority: 4 },
  ],
} as const;
