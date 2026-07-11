import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { useAuth } from "../state/auth";
import type { AdminDashboard, Capacity, Lot, Me, Mission, Proposal, Wallet } from "./types";

/** Requêtes centralisées — une seule source de vérité pour les clés de cache. */
export const useMe = () =>
  useQuery<Me>({ queryKey: ["me"], queryFn: () => api.get("/auth/me") });

export const useLots = () =>
  useQuery<Lot[]>({ queryKey: ["lots"], queryFn: () => api.get("/lots"), refetchInterval: 20_000 });

export const useLot = (id?: string) =>
  useQuery<Lot>({ queryKey: ["lots", id], queryFn: () => api.get(`/lots/${id}`), enabled: !!id });

/** Lots appartenant aux organisations de l'utilisateur connecté (espace producteur). */
export function useMyLots() {
  const me = useMe();
  const lots = useLots();
  const orgIds = new Set((me.data?.memberships ?? []).map((m) => m.organization.id));
  return {
    ...lots,
    data: me.data && lots.data ? lots.data.filter((l) => orgIds.has(l.producerOrganizationId)) : undefined,
    isLoading: lots.isLoading || me.isLoading,
  };
}

export const useMissions = () =>
  useQuery<Mission[]>({ queryKey: ["missions"], queryFn: () => api.get("/missions"), refetchInterval: 20_000 });

export const useAvailableMissions = () =>
  useQuery<Mission[]>({ queryKey: ["missions", "available"], queryFn: () => api.get("/missions/available"), refetchInterval: 15_000 });

export const useProposals = () =>
  useQuery<Proposal[]>({ queryKey: ["proposals"], queryFn: () => api.get("/proposals"), refetchInterval: 20_000 });

export const useWallets = () =>
  useQuery<Wallet[]>({ queryKey: ["wallet"], queryFn: () => api.get("/wallet") });

export const useCapacities = () =>
  useQuery<Capacity[]>({ queryKey: ["capacities"], queryFn: () => api.get("/valorizer/capacities") });

export const useAdminDashboard = () =>
  useQuery<AdminDashboard>({ queryKey: ["admin", "dashboard"], queryFn: () => api.get("/admin/dashboard"), refetchInterval: 25_000 });

/** Organisation principale de l'utilisateur courant (producteur / valorisateur). */
export function useMyOrg() {
  const me = useMe();
  return { ...me, org: me.data?.memberships[0]?.organization };
}

export function useIsMine() {
  const { user } = useAuth();
  return (ownerId?: string | null) => !!user && ownerId === user.id;
}
