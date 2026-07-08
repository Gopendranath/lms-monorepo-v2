import { Badge } from "@lms/ui/components/badge";

const statusMap: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  active: "default",
  inactive: "secondary",
  approved: "default",
  pending: "secondary",
  rejected: "destructive",
  completed: "outline",
  published: "default",
  archived: "secondary",
  draft: "outline",
  banned: "destructive",
  superadmin: "default",
  admin: "default",
  maintainer: "outline",
  user: "secondary",
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const variant = statusMap[status.toLowerCase()] ?? "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}
