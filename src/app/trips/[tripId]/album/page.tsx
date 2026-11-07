"use client";

import { Images } from "@/components/icons";
import { PageHeader, TabPage } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/card";

export default function AlbumPage() {
  return (
    <TabPage>
      <PageHeader title="앨범" large />
      <EmptyState icon={<Images weight="duotone" />} title="함께 찍은 사진을 모아보세요" description="곧 여행 사진을 올리고 함께 볼 수 있어요." />
    </TabPage>
  );
}
