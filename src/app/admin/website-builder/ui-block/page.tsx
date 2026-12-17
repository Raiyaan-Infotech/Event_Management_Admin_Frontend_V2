import { UiBlockContent } from "../_components/ui-block-content";

export const metadata = {
    title: "Web UI Block · Website Builder",
    description: "Manage page UI section sequence and block visibility",
};

export default function WebUIBlockPage() {
    return <UiBlockContent initialPageSlug="home" />;
}
