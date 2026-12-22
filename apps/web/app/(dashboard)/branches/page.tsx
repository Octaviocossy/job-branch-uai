import { BranchesView } from "@/features/branches/branches-view";

export default async function BranchesPage({ searchParams }: { searchParams: Promise<{ cvVersion?: string }> }) {
  const { cvVersion } = await searchParams;

  return <BranchesView cvVersionId={cvVersion} />;
}
