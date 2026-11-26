import { redirect } from "next/navigation";

export default async function OrgHome({ params }: PageProps<"/[orgId]">) {
  const { orgId } = await params;
  redirect(`/${orgId}/journal`);
}
