import type { Metadata } from "next";
import SignatureExperience from "@/components/models/SignatureExperience";
import { signatureBaseModels } from "@/lib/signatureCollections";

export const metadata: Metadata = {
  title: "Signature Models | OKNO",
  description:
    "Explore the OKNO Signature collection together, then discover each modular home in detail.",
};

export default function SignatureModelsPage() {
  const signatureModels = signatureBaseModels;

  if (!signatureModels.length) return null;
  return <SignatureExperience models={signatureModels} />;
}
