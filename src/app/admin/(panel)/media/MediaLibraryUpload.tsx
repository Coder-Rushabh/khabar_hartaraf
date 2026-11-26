"use client";

import { useRouter } from "next/navigation";
import { MediaUploader } from "@/components/admin/MediaUploader";

export function MediaLibraryUpload() {
  const router = useRouter();
  return <MediaUploader onDone={() => router.refresh()} />;
}
