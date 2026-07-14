import Link from "next/link";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { MarketingShell } from "@/components/marketing-shell";

interface CheckoutFailedPageProps {
  searchParams: Promise<{ course_id?: string | string[] }>;
}

export default async function CheckoutFailedPage({
  searchParams,
}: CheckoutFailedPageProps) {
  const params = await searchParams;
  const raw = params.course_id;
  const courseId = Array.isArray(raw) ? raw[0] : raw;
  const retryHref = courseId ? `/courses/${courseId}` : "/courses";

  return (
    <MarketingShell>
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center px-4 py-16">
        <Card className="w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <AlertTriangle className="size-6" />
            </div>
            <CardTitle className="text-2xl">Payment cancelled</CardTitle>
            <CardDescription>
              Your payment was not completed. No charges were made.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" render={<Link href={retryHref} />}>
              <RotateCcw className="mr-1.5 size-4" />
              Try again
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              render={<Link href="/courses" />}
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Back to catalog
            </Button>
          </CardContent>
        </Card>
      </div>
    </MarketingShell>
  );
}
