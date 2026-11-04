"use client";

import { PageHeader, TabPage } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/card";

export default function Page() {
  return (
    <TabPage>
      <PageHeader title="일정" />
      <EmptyState title="준비 중이에요" />
    </TabPage>
  );
}
