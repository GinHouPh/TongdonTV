import type { JSX } from "react";
import { PublishingQueueScreen } from "@/components/publishing/publishing-queue-screen";

export default function PublishingApprovePage(): JSX.Element {
  return <PublishingQueueScreen stage="approve" />;
}
