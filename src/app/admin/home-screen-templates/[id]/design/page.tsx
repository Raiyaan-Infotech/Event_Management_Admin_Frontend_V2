import { redirect } from 'next/navigation';

/** An old link: a design is now added in the App Studio tab of Edit Theme. */
export default async function AddThemeDesignPage({ params }: { params: Promise<{ id: string }> }) {
    redirect(`/admin/home-screen-templates/${Number((await params).id)}/edit?tab=studio`);
}
