import type { Metadata } from "next";
import { DemoApp } from "@/components/demo-app";

export const metadata: Metadata = {
  title: "Save This demo",
  description: "Try Save This with a sample library. Nothing to install or sign up for.",
};

export default function DemoPage() {
  return <DemoApp />;
}
