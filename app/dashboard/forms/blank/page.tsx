import type { Metadata } from "next";
import BlankFormStarter from "@/components/workspace/BlankFormStarter";

export const metadata: Metadata = { title: "Creating your form | EventFlow Forms" };

export default function BlankFormPage() {
  return <BlankFormStarter />;
}