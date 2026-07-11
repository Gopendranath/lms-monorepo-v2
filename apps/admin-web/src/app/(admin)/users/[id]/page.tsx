import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { UserDetailClient } from "./user-detail-client";
import type { User } from "@/hooks/use-users";

interface UserDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function UserDetailPage({ params }: UserDetailPageProps) {
  const { id } = await params;

  let user: User;
  try {
    user = await serverFetch<User>(`/admin/users/${id}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/users"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Users
        </Link>
      </div>
      <UserDetailClient initialUser={user} />
    </div>
  );
}
