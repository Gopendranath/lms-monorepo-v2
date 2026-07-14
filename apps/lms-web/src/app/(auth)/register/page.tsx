import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/register-form";

export const metadata: Metadata = {
  title: "Create account — LMS",
};

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
