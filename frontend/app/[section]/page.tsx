import { notFound } from "next/navigation";
import { LingoApp } from "../lingo-app";

const sections = ["dashboard", "reading", "writing", "speaking", "vocabulary", "progress", "resources", "settings"];

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section)) notFound();
  return <LingoApp section={section} />;
}
