export type Relationship = {
  id: string;
  from: string;
  to: string;
  type: number;
  qty: number;
  option: number;
  condition: string;
  note: string;
  proof: string;
  publish: boolean;
  inverse: boolean;
  removed: string;
  reason: string;
  revision: number;
  preferred: boolean;
};

export type RelationshipEvent = {
  id: string;
  relation: string;
  revision: number;
  date: string;
  reason: string;
  snapshot: Relationship;
};

export type RelationshipDraft = {
  catalogToken: string;
  articleRevisions: Record<string, number>;
  links: Relationship[];
};
