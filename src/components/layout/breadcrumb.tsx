"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

// Map URL segments to translation keys
const segmentTranslationMap: Record<string, string> = {
  // Main navigation
  "users": "nav.employees",
  "roles": "nav.roles",
  "permissions": "nav.permissions",
  "settings": "nav.settings",
  "profile": "nav.profile",
  "activity-logs": "nav.activity_logs",
  "platform": "nav.platform",

  // Settings sub-pages
  "general": "settings.general",
  "email": "settings.email",
  "templates": "settings.email_templates",
  "phone": "settings.phone_number",
  "languages": "settings.languages",
  "currencies": "settings.currencies",
  "media": "settings.media",
  "website-tracking": "settings.website_tracking",
  "admin-apperance": "settings.dashboard_theme",
  "admin-settings": "settings.site_settings",
  "campaigns": "settings.email_campaigns",
  "social-login": "settings.social_login",
  "translations": "nav.translations",
  "locations": "settings.locations",
  "timezone": "settings.timezone",
  "cache": "settings.cache",
  "optimize": "settings.optimize",
  "missing": "nav.missing_keys",

  // Actions
  "create": "common.create",
  "edit": "common.edit",
  "view": "common.view",

  // Content modules
  "contacts": "nav.contact",
  "blog": "nav.blog",
  "ads": "nav.ads",
  "banners": "nav.banners",
  "announcements": "nav.announcements",
  "approvals": "nav.approvals",
  "plugins": "nav.plugins",
  "payments": "nav.payments",
  "companies": "nav.companies",
  "vendors": "nav.vendors",

  // Appearance
  "appearance": "nav.appearance",
  "theme": "appearance.theme",
  "menu": "appearance.menu",
  "theme-option": "appearance.theme_options",
};

export default function Breadcrumb() {
  const pathname = usePathname();
  const { t } = useTranslation();

  // Remove "admin" + remove numeric IDs
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .slice(1) // skip 'admin'
    .filter(segment => isNaN(Number(segment))); // remove numeric IDs

  const getLabel = (segment: string, index: number): string => {
    /**
     * "templates" is ambiguous on its own: `/admin/settings/templates`
     * (notification/email templates) and `/admin/templates` (the invitation
     * Templates module) both end in this literal segment, and the map below
     * is keyed by segment name alone. Without this check the second one
     * always read as "Email Templates" — the label the FIRST one owns.
     */
    if (segment === "templates" && segments[index - 1] === "notifications") {
      return "Message Templates";
    }
    if (segment === "templates" && segments[index - 1] !== "settings") {
      return "Invitation";
    }

    if (segment === "providers" && segments[index - 1] === "communication") return "Provider Management";
    if (segment === "msg91") return "MSG91";
    if (segment === "whatsapp" && segments[index - 1] === "providers") return "Meta WhatsApp";
    if (segment === "home-screen-templates") return "Home Screen Themes";
    if (segment === "app-studio") return "App Studio";
    if (segment === "app-banners") return "Ad Management";
    if (segment === "leads") return "Lead Management";
    if (segment === "participant-reports") return "Participant Reports";
    if (segment === "organizer-support") return "Organizer Support";
    if (segment === "create" && segments[index - 1] === "app-banners") return "Create Ad";
    if (segment === "edit" && segments[index - 1] === "app-banners") return "Edit Ad";
    // Theme action pages (/home-screen-templates/:id/...); the numeric id is already dropped.
    if (segment === "replace-screenshot") return "Replace Theme";
    if (segment === "set-default") return "Set as Default";
    if (segment === "events" && segments[index - 1] === "home-screen-templates") return "Assigned Events";
    if (segment === "status" && segments[index - 1] === "home-screen-templates") return "Change Theme Status";
    if (segment === "preview" && segments[index - 1] === "home-screen-templates") return "Preview Theme";
    if (segment === "edit" && segments[index - 1] === "home-screen-templates") return "Edit Theme";
    if (segment === "create" && segments[index - 1] === "home-screen-templates") return "Create Theme";
    if (segment === "categories" && segments[index - 1] === "home-screen-templates") return "Home Screen Categories";

    const translationKey = segmentTranslationMap[segment];

    if (translationKey) {
      return t(
        translationKey,
        segment
          .split("-")
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ")
      );
    }

    // fallback
    return segment
      .split("-")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const items = [
    { label: t("nav.dashboard", "Dashboard"), href: "/admin" },
    ...segments.map((segment, index) => ({
      label: getLabel(segment, index),
      href: `/admin/${segments.slice(0, index + 1).join("/")}`,
    })),
    // Theme View Details (/home-screen-templates/:id) has no word segment of its own.
    ...(/\/home-screen-templates\/\d+$/.test(pathname) ? [{ label: "View Details", href: pathname }] : []),
  ];

  if (pathname === "/admin") {
    return null;
  }

  return (
    <nav className="flex items-center gap-2 text-[13px] text-muted-foreground min-w-0 overflow-x-auto whitespace-nowrap scrollbar-none">
      {/* Home Icon */}
      <Link
        href="/admin"
        className="hover:text-foreground transition-colors shrink-0"
      >
        <Home className="h-4 w-4" />
      </Link>

      {items.slice(1).map((item, index) => (
        <div key={item.href} className="flex items-center gap-2 shrink-0">
          <ChevronRight className="h-4 w-4" />

          {index === items.length - 2 ? (
            <span className="text-foreground font-medium max-w-[200px] truncate md:max-w-none">
              {item.label}
            </span>
          ) : (
            <Link
              href={item.href}
              className="hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          )}
        </div>
      ))}
    </nav>
  );
}