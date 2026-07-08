import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";
import type { UserRole } from "./use-users";

export interface SystemSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  defaultUserRole: UserRole;
  maxUploadSize: number;
  registrationEnabled: boolean;
  emailVerificationRequired: boolean;
  analyticsEnabled: boolean;
}

export function useSettings(initialData?: SystemSettings) {
  return useQuery({
    queryKey: queryKeys.settings.detail(),
    queryFn: () => api("/admin/system/settings").get<SystemSettings>(),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
  });
}

export function useSaveSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: SystemSettings) =>
      api("/admin/system/settings").patch(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all });
      toast.success("Settings saved");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
