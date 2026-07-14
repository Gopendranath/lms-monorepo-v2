import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { MarketingShell } from "@/components/marketing-shell";
import { CheckoutSuccessView } from "@/components/checkout-success-view";
import { requireSession } from "@/lib/session";

interface CheckoutSuccessPageProps {
  searchParams: Promise<{ session_id?: string | string[] }>;
}

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  const session = await requireSession();
  const params = await searchParams;
  const raw = params.session_id;
  const sessionId = Array.isArray(raw) ? raw[0] : raw;

  if (!sessionId) {
    redirect("/courses");
  }

  return (
    <MarketingShell>
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center px-4 py-16">
        <Card className="w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="size-6" />
            </div>
            <CardTitle className="text-2xl">Payment received</CardTitle>
            <CardDescription>
              Thanks, {session.user.name}. We&apos;re finalizing your
              enrollment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CheckoutSuccessView sessionId={sessionId} />
          </CardContent>
        </Card>
      </div>
    </MarketingShell>
  );
}
