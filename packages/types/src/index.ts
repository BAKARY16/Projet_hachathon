export type ApiResponse<T> = { data: T; message?: string };
export const ACTOR_ROLES = ["PRODUCER", "COLLECTOR", "VALORIZER", "PLATFORM_ADMIN", "AUTHORITY"] as const;
export type ActorRole = typeof ACTOR_ROLES[number];
