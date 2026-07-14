import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { CheckoutSuccessModal } from "@/components/checkout-success-modal";

interface CheckoutSuccessPageProps {
  searchParams: Promise<{ session_id?: string | string[] }>;
}

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  await requireSession();
  const params = await searchParams;
  const raw = params.session_id;
  const sessionId = Array.isArray(raw) ? raw[0] : raw;

  if (!sessionId) {
    redirect("/courses");
  }

  return <CheckoutSuccessModal sessionId={sessionId} />;
}
