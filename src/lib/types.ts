export type Role = "admin" | "member";
export type Priority = "normal" | "important" | "urgent";
export type EventStatus = "pending" | "completed" | "approved";
export type Category = "school" | "health" | "home" | "sport" | "social" | "other";
export type Pet = "mochi" | "bunny" | "dango" | "tofu";

export interface Family {
  id: string;
  name: string;
  invite_code: string;
}

export interface Member {
  id: string;
  family_id: string;
  name: string;
  nickname?: string;
  age?: number;
  relationship: string;
  role: Role;
  pet?: Pet;
}

export interface FamilyEvent {
  id: string;
  family_id: string;
  title: string;
  starts_at: string; // ISO 8601
  category: Category;
  priority: Priority;
  assign_all: boolean;
  created_by?: string | null; // Member.id que lo creó
  assignees: string[]; // Member.id
  status: EventStatus;
}

export interface EventMessage {
  id: string;
  event_id: string;
  author_id: string;
  body: string;
  created_at: string;
}
