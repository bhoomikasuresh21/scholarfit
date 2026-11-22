export interface Citation {
  scholarship_id: string;
  slug: string;
  title: string;
  official_url: string;
  source_name: string;
}

export interface AssistantAnswer {
  answer: string;
  citations: Citation[];
  model: string;
  grounded: boolean;
  disclaimer: string;
  eligibility_status: string;
}

export interface AssistantQuestion {
  question: string;
  profile_id?: string | null;
}
