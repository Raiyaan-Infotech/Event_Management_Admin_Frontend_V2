"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useNavigationLoader } from "@/components/common/navigation-loader-provider";
import {
  ChevronDown,
  LayoutDashboard,
  Settings,
  Menu,
  Building2,
  Users,
  Megaphone,
  HelpCircle,
  FileQuestion,
  Image,
  CreditCard,
  Store,
  Package,
  Calendar,
  BarChart2,
  MessageSquare,
  Bell,
  Mail,
  MessageCircle,
  Phone,
  Globe,
  Layers,
  Sliders,
  FileText,
  Palette,
  LayoutGrid,
  Award,
  Flag,
  Folder,
  Frame,
  GalleryHorizontal,
  UserPlus,
  LogIn,
  Monitor,
  Search,
  Star,
  DollarSign,
  Video,
  Plus,
  Sparkles,
  Lock,
  Languages,
  LayoutList,
  LayoutTemplate,
  Tag,
  Repeat,
  UserRound,
  UtensilsCrossed,
  FileEdit,
  Type,
  ClipboardList,
  Smartphone,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Inbox,
  Headset,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarHeader,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useSettingsByGroup } from "@/hooks/use-settings";
import { useTranslation } from "@/hooks/use-translation";
import { useAuth } from "@/hooks/use-auth";
import { usePermissionCheck } from "@/hooks";
import { PageLoader } from "@/components/common/page-loader";
import { useUiBlocksData } from "@/hooks/useUiBlocks";
import { useSupportUnread } from "@/hooks/use-organizer-support";

/** Organizers who wait for an answer. */
function SupportUnread() {
  const { data: count } = useSupportUnread();
  if (!count) return null;
  return (
    <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground ring-1 ring-primary-foreground/60">
      {count > 99 ? "99+" : count}<span className="sr-only"> unread</span>
    </span>
  );
}

interface MenuItem {
  labelKey: string;
  href?: string;
  icon: React.ElementType;
  children?: MenuItem[];
  permission?: string;
  minLevel?: number;
  developerOnly?: boolean;
  /** A live number after the label. Its own component, so a new number does not redraw the menu. */
  Count?: React.ComponentType;
  pluginSlug?: string; // if set, item is hidden when plugin is inactive
  badge?: string;
  uiBlockKey?: string; // if set, item is hidden when this UI block is toggled off
  activeUnder?: string; // also highlighted on this path and every page below it
}

const menuItems: MenuItem[] = [
  {
    labelKey: "nav.dashboard",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    labelKey: "nav.companies",
    href: "/admin/companies",
    icon: Building2,
    developerOnly: true,
  },
  {
    labelKey: "nav.vendors",
    href: "/admin/vendors",
    icon: Store,
    permission: "vendors.view",
  },
  {
    labelKey: "nav.employees",
    href: "/admin/platform/users",
    icon: Users,
    permission: "employees.view",
  },
  {
    // People who signed themselves up on the public website (`website_clients`),
    // NOT the vendor portal's own client list (`vendor_clients`).
    labelKey: "nav.clients",
    href: "/admin/clients",
    icon: UserRound,
    permission: "website_clients.view",
  },
  {
    labelKey: "nav.menu_management",
    icon: LayoutList,
    children: [
      { labelKey: "nav.event_menus", href: "/admin/menu-management/menus", icon: LayoutList, permission: "event_menus.view" },
      { labelKey: "nav.event_categories", href: "/admin/menu-management/event-categories", icon: Folder, permission: "event_categories.view" },
      // The two dropdowns the MOBILE APP's guest registration form offers.
      // Filed here because they are category-scoped taxonomies exactly like the
      // three above, and are edited the same way.
      { labelKey: "nav.guest_relationships", href: "/admin/menu-management/guest-relationships", icon: Users, permission: "guest_relationship_options.view" },
      { labelKey: "nav.guest_food_preferences", href: "/admin/menu-management/guest-food-preferences", icon: UtensilsCrossed, permission: "guest_food_preference_options.view" },
      // Contact Person responsibilities per event category (2026-10-27).
      { labelKey: "Responsibilities", href: "/admin/menu-management/responsibilities", icon: ClipboardList, permission: "event_responsibilities.view" },
    ],
  },
  {
    // Invitation templates — the design a client's event invitation is rendered
    // from. NOT the Website Builder's Templates, which are website themes.
    //
    // This WAS flat, deliberately, because a one-child group is a disclosure
    // triangle that reveals nothing. It is a group now that there are genuinely
    // three separate things behind it, each with its own permission. "Create
    // Template" is still only the button at the top of the list, not a child.
    // Renamed "Templates" → "Invitation" (Jamal, 2026-10-30); "Template" is
    // now the mobile app home screen designs below. Routes unchanged.
    labelKey: "Invitation",
    icon: LayoutTemplate,
    children: [
      {
        labelKey: "All Invitations",
        href: "/admin/templates",
        icon: LayoutTemplate,
        permission: "event_templates.view",
      },
      {
        // The DESIGN family — Elegant, Floral, Traditional. Not event
        // categories, and not the Website Builder's template categories.
        labelKey: "Template Categories",
        href: "/admin/templates/categories",
        icon: Folder,
        permission: "template_categories.view",
      },
      {
        // Uploaded border artwork, classified by a template category.
        labelKey: "Frame Styles",
        href: "/admin/templates/frame-styles",
        icon: Frame,
        permission: "frame_styles.view",
      },
      {
        // Ornament images placed INSIDE a template — corners, dividers, tops.
        // A frame surrounds the invitation; a decoration is one part of it.
        labelKey: "Decorations",
        href: "/admin/templates/decorations",
        icon: Sparkles,
        permission: "decorations.view",
      },
      {
        // Fonts added for templates — an uploaded file or a link. Shown with
        // the templates permission: a font exists only to be picked in the
        // template wizard, so it has no permission of its own.
        labelKey: "Fonts",
        href: "/admin/templates/fonts",
        icon: Type,
        permission: "event_templates.view",
      },
    ],
  },
  {
    // Mobile app home screen themes per event category (2026-10-30; renamed
    // "Template -> Home Screen Templates" to "Mobile App -> Home Screen Themes" 2026-12-11).
    labelKey: "Mobile App",
    icon: Smartphone,
    children: [
      {
        // App Studio (/admin/app-studio) has no entry of its own since 2026-12-22: it opens
        // from this page (Edit Theme, and the App Studio button).
        labelKey: "Home Screen Themes",
        href: "/admin/home-screen-templates",
        activeUnder: "/admin/app-studio",
        icon: Smartphone,
        permission: "home_screen_templates.view",
      },
    ],
  },
  {
    // Ads in the mobile app's Home carousel (2026-12-28). The address says "banners": ad
    // blockers stop addresses with "ad-" or "/ads" in them.
    labelKey: "Ad Management",
    href: "/admin/app-banners",
    icon: GalleryHorizontal,
    permission: "app_banners.view",
  },
  {
    // Event enquiries sent from the mobile app (2026-12-28).
    labelKey: "Lead Management",
    href: "/admin/leads",
    icon: UserPlus,
    permission: "leads.view",
  },
  {
    // People reported by other participants in the mobile app (2026-12-29).
    labelKey: "Participant Reports",
    href: "/admin/participant-reports",
    icon: Flag,
    permission: "participant_reports.view",
  },
  {
    // Chat with the organizers who use Event Studio (2026-12-30).
    labelKey: "Organizer Support",
    href: "/admin/organizer-support",
    icon: Headset,
    permission: "organizer_support.view",
    Count: SupportUnread,
  },
  {
    // Home Screen Categories keep their own "Template" group, as before (2026-12-11).
    labelKey: "Template",
    icon: Smartphone,
    children: [
      {
        // The style master (2026-10-31).
        labelKey: "Home Screen Categories",
        href: "/admin/home-screen-templates/categories",
        icon: Folder,
        permission: "home_screen_categories.view",
      },
    ],
  },
  {
    // Daily event limits per date (2026-11-12): Daily Booking list, configs, special limit overrides.
    labelKey: "Event Availability",
    icon: CalendarClock,
    children: [
      { labelKey: "Daily Booking", href: "/admin/event-availability", icon: CalendarDays, permission: "event_availability.view" },
      { labelKey: "Availability Configs", href: "/admin/event-availability/configs", icon: Settings, permission: "event_availability.view" },
      { labelKey: "Special Limits Override", href: "/admin/event-availability/overrides", icon: CalendarRange, permission: "event_availability.view" },
      { labelKey: "Allocation Requests", href: "/admin/event-availability/requests", icon: Inbox, permission: "event_availability.view" },
    ],
  },
  {
    labelKey: "nav.reports",
    href: "/admin/reports",
    icon: BarChart2,
    permission: "reports.view",
  },
  {
    labelKey: "nav.marketing",
    icon: Megaphone,
    children: [
      { labelKey: "nav.media", href: "/admin/media", icon: Image, permission: "media.view" },
    ],
  },
  {
    labelKey: "nav.communication",
    icon: MessageSquare,
    children: [
      { labelKey: "Push Notifications", href: "/admin/settings/push-notifications", icon: Bell, permission: "settings.view" },
      { labelKey: "MSG91 Provider", href: "/admin/communication/providers/msg91", icon: MessageSquare, permission: "settings.view" },
      { labelKey: "WhatsApp Provider", href: "/admin/communication/providers/whatsapp", icon: MessageCircle, permission: "settings.view" },
      { labelKey: "nav.support", href: "/admin/support", icon: MessageCircle, permission: "support.view" },
      { labelKey: "nav.contact", href: "/admin/contact", icon: Phone, permission: "contact.view" },
    ],
  },
  {
    // Admin-authored message BLUEPRINTS (RSVP Confirmation, Event Reminder, ...),
    // scoped by notification/event category. Distinct from nav.communication's
    // "Push Notifications", which is the FCM connection config, and from
    // "nav.notifications", which is the admin's own mail-notification inbox.
    labelKey: "Notification Templates",
    icon: FileEdit,
    children: [
      {
        labelKey: "Message Templates",
        href: "/admin/notifications/templates",
        icon: FileEdit,
        permission: "notification_templates.view",
      },
      {
        labelKey: "Notification Categories",
        href: "/admin/notifications/categories",
        icon: Tag,
        permission: "notification_categories.view",
      },
    ],
  },
  {
    labelKey: "nav.subscription_management",
    icon: Package,
    children: [
      { labelKey: "nav.subscription_plans", href: "/admin/subscriptions", icon: Package, permission: "subscription_plans.view" },
      { labelKey: "nav.plan_types", href: "/admin/plan-types", icon: Repeat, permission: "plan_types.view" },
      { labelKey: "nav.plan_badges", href: "/admin/subscriptions/badges", icon: Award, permission: "plan_badges.view" },
    ],
  },
  {
    labelKey: "Website Builder",
    icon: Globe,
    children: [
      // ── GLOBAL MAIN PARENT ITEMS ───────────────────────────────────────
      { labelKey: "Header", href: "/admin/website-builder/header", icon: FileText },
      { labelKey: "Navbar", href: "/admin/website-builder/nav-menu", icon: Menu },
      { labelKey: "Footer", href: "/admin/website-builder/footer", icon: Settings },

      // ── HOME PAGE ──────────────────────────────────────────────────────
      {
        labelKey: "Home",
        icon: Monitor,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section", icon: Monitor },
          { labelKey: "Highlights (Outline)", href: "/admin/website-builder/highlights/home/1", icon: Sparkles },
          { labelKey: "Template", href: "/admin/website-builder/templates", icon: LayoutGrid },
          { labelKey: "Highlights (BG Filled)", href: "/admin/website-builder/highlights/home/2", icon: Sparkles },
          { labelKey: "Testimonials", href: "/admin/website-builder/testimonials", icon: Star },
          { labelKey: "Login & Demo", href: "/admin/website-builder/login-demo/home", icon: LogIn },
        ],
      },
      // ── FEATURES PAGE ─────────────────────────────────────────────────
      {
        labelKey: "Features",
        icon: Layers,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section?page=features", icon: Monitor },
          { labelKey: "Features", href: "/admin/website-builder/features", icon: Layers },
          { labelKey: "Sign In & Demo", href: "/admin/website-builder/login-demo/features?variant=variant_2", icon: LogIn },
          { labelKey: "Highlights", href: "/admin/website-builder/highlights/features/1", icon: Sparkles },
          { labelKey: "Sign In with Price Plan", href: "/admin/website-builder/login-demo/features?variant=variant_6", icon: DollarSign },
        ],
      },
      // ── TEMPLATE PAGE ─────────────────────────────────────────────────
      {
        labelKey: "Template",
        icon: LayoutGrid,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section?page=template", icon: Monitor },
          { labelKey: "Template", href: "/admin/website-builder/templates", icon: LayoutGrid },
          { labelKey: "Sign In with Price Plan", href: "/admin/website-builder/login-demo/template", icon: DollarSign },
          { labelKey: "Highlights", href: "/admin/website-builder/highlights/template/1", icon: Sparkles },
        ],
      },
      // ── PRICING PAGE ──────────────────────────────────────────────────
      {
        labelKey: "Pricing",
        icon: DollarSign,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section?page=pricing", icon: Monitor },
          { labelKey: "Plans & Pricing", href: "/admin/website-builder/pricing-plans", icon: DollarSign },
          { labelKey: "Plan Features", href: "/admin/website-builder/pricing-features", icon: Layers },
          { labelKey: "Highlights", href: "/admin/website-builder/highlights/pricing/1", icon: Sparkles },
          { labelKey: "Contact & Signup Demo", href: "/admin/website-builder/login-demo/pricing", icon: LogIn },
        ],
      },
      // ── HOW IT WORKS PAGE ─────────────────────────────────────────────
      {
        labelKey: "How It's Work",
        icon: HelpCircle,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section?page=how-it-works", icon: Monitor },
          { labelKey: "Videos", href: "/admin/website-builder/video-tutorials", icon: Video },
          { labelKey: "Highlights", href: "/admin/website-builder/highlights/how-it-works/1", icon: Sparkles },
          { labelKey: "Signup Demo", href: "/admin/website-builder/login-demo/how-it-works", icon: LogIn },
        ],
      },
      // ── CONTACT PAGE ──────────────────────────────────────────────────
      {
        labelKey: "Contact",
        icon: Mail,
        children: [
          { labelKey: "Hero Section", href: "/admin/website-builder/hero-section?page=contact", icon: Monitor },
          { labelKey: "Highlights", href: "/admin/website-builder/highlights/contact/1", icon: Sparkles },
          { labelKey: "Contact form with Map", href: "/admin/website-builder/contact-us", icon: Mail },
          { labelKey: "FAQ's", href: "/admin/website-builder/faqs", icon: HelpCircle },
          { labelKey: "Chat & Signup Demo", href: "/admin/website-builder/login-demo/contact", icon: LogIn },
        ],
      },
      // ── GALLERY MODULE ────────────────────────────────────────────────
      {
        labelKey: "Gallery",
        icon: GalleryHorizontal,
        children: [
          { labelKey: "Gallery Images", href: "/admin/website-builder/gallery", icon: GalleryHorizontal },
          { labelKey: "Gallery Categories", href: "/admin/website-builder/gallery/categories", icon: Folder },
        ],
      },
      // ── OTHER SETTINGS & CONTENT MODULES ──────────────────────────────
      {
        labelKey: "Content Modules",
        icon: Layers,
        children: [
          { labelKey: "Features Builder", href: "/admin/website-builder/features", icon: Layers, uiBlockKey: "features" },
          { labelKey: "How It Works", href: "/admin/website-builder/how-it-works", icon: HelpCircle, uiBlockKey: "how-it-works" },
          { labelKey: "Pricing Plans", href: "/admin/website-builder/pricing-plans", icon: DollarSign, uiBlockKey: "pricing-plans" },
          { labelKey: "Testimonials", href: "/admin/website-builder/testimonials", icon: Star, uiBlockKey: "testimonials" },
          {
            labelKey: "Event Templates",
            icon: LayoutGrid,
            uiBlockKey: "templates",
            children: [
              { labelKey: "Event Templates", href: "/admin/website-builder/templates", icon: LayoutGrid },
              { labelKey: "Template Categories", href: "/admin/website-builder/templates/categories", icon: Folder },
            ],
          },
          {
            labelKey: "FAQs",
            icon: HelpCircle,
            uiBlockKey: "faqs",
            children: [
              { labelKey: "All FAQs", href: "/admin/website-builder/faqs", icon: HelpCircle },
              { labelKey: "FAQ Categories", href: "/admin/website-builder/faqs/categories", icon: Folder },
            ],
          },
          {
            labelKey: "Video Tutorials",
            icon: Video,
            uiBlockKey: "video-tutorials",
            children: [
              { labelKey: "All Video Tutorials", href: "/admin/website-builder/video-tutorials", icon: Video },
              { labelKey: "Categories", href: "/admin/website-builder/video-tutorials/categories", icon: Folder },
              { labelKey: "Sub Categories", href: "/admin/website-builder/video-tutorials/subcategories", icon: Folder },
              { labelKey: "Difficulty Levels", href: "/admin/website-builder/video-tutorials/difficulty-levels", icon: BarChart2 },
              { labelKey: "Tutorial Types", href: "/admin/website-builder/video-tutorials/types", icon: Sliders },
            ],
          },
          {
            labelKey: "Contact Us",
            icon: Mail,
            uiBlockKey: "contact_us",
            children: [
              { labelKey: "Contact Settings", href: "/admin/website-builder/contact-us", icon: Mail },
              { labelKey: "Categories", href: "/admin/website-builder/contact-us/categories", icon: Folder },
              { labelKey: "Contact List", href: "/admin/website-builder/contact-us/list", icon: FileText },
            ],
          },
          {
            labelKey: "Slider",
            icon: Folder,
            children: [
              { labelKey: "Simple Slider", href: "/admin/website-builder/simple-slider", icon: Folder, uiBlockKey: "basic-slider" },
              { labelKey: "Advance Slider", href: "/admin/website-builder/advance-slider", icon: Calendar, uiBlockKey: "advance-slider" },
            ],
          },
          {
            labelKey: "Portfolio",
            icon: Award,
            children: [
              { labelKey: "Sponsors", href: "/admin/website-builder/sponsors", icon: Award, uiBlockKey: "basic-sponsors" },
              { labelKey: "Clients", href: "/admin/website-builder/clients", icon: Users, uiBlockKey: "basic-clients" },
            ],
          },
        ],
      },
      // ── GENERAL SETTINGS (flat, no parent group) ──────────────────────
      { labelKey: "Web UI Block", href: "/admin/website-builder/ui-block", icon: LayoutGrid },
      { labelKey: "Languages", href: "/admin/website-builder/languages", icon: Languages },
      { labelKey: "Translations", href: "/admin/website-builder/translations", icon: Globe },
      { labelKey: "Theme Color", href: "/admin/website-builder/theme-color", icon: Palette, uiBlockKey: "theme-color" },
      { labelKey: "SEO Settings", href: "/admin/website-builder/seo", icon: Search, uiBlockKey: "seo" },
      { labelKey: "Login Page", href: "/admin/website-builder/login-page", icon: LogIn, uiBlockKey: "login-page" },
      {
        labelKey: "Custom Pages",
        icon: FileText,
        uiBlockKey: "pages",
        children: [
          { labelKey: "Pages List", href: "/admin/website-builder/pages", icon: FileText },
          { labelKey: "Create Page", href: "/admin/website-builder/pages/create", icon: FileText },
        ],
      },
    ],
  },
  {
    labelKey: "nav.settings",
    href: "/admin/settings",
    icon: Settings,
    permission: "settings.view",
  },
];

/**
 * The open page's entry: the theme's solid primary colour with a bar on its left edge.
 * The bar uses the sidebar's own text colour, so the entry stands out on any sidebar
 * colour set in Appearance, also when that colour is close to the primary one. Hover is a
 * lighter wash of the hover colour from Appearance, so it is not mistaken for the open page.
 */
const ACTIVE_ITEM =
  "hover:bg-sidebar-accent/60 data-[active=true]:bg-sidebar-primary data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary-foreground data-[active=true]:shadow-[inset_3px_0_0_hsl(var(--sidebar-foreground))] data-[active=true]:hover:bg-sidebar-primary data-[active=true]:hover:text-sidebar-primary-foreground data-[active=true]:[&>svg]:text-sidebar-primary-foreground";
/** A group that holds the open page. */
const ACTIVE_GROUP = "hover:bg-sidebar-accent/60 data-[has-active=true]:bg-sidebar-foreground/10 data-[has-active=true]:font-semibold";

/** Every link that is shown, also those inside groups. */
const visibleLeaves = (items: MenuItem[], visible: (children?: MenuItem[]) => MenuItem[]): MenuItem[] =>
  items.flatMap((item) => (item.children ? visibleLeaves(visible(item.children), visible) : item.href ? [item] : []));

/** How well an entry fits the open page; 0 = not at all. The longest address wins, then the one that names the query. */
const matchScore = (item: MenuItem, pathname: string, query: URLSearchParams | null): number => {
  const under = (path: string) => (pathname === path || pathname.startsWith(`${path}/`) ? path.length * 10 : 0);
  const [path, wanted] = item.href!.split("?");
  if (path === "/admin") return pathname === path ? 1 : 0;
  const other = item.activeUnder ? under(item.activeUnder) : 0;
  const pairs = [...new URLSearchParams(wanted)];
  return pairs.every(([key, value]) => query?.get(key) === value) ? Math.max(under(path) && under(path) + pairs.length, other) : other;
};

const findActiveItem = (items: MenuItem[], pathname: string, query: URLSearchParams | null, clicked: MenuItem | null): MenuItem | null => {
  let best: MenuItem | null = null;
  let bestScore = 0;
  for (const item of items) {
    const score = matchScore(item, pathname, query);
    if (score > bestScore || (score > 0 && score === bestScore && item === clicked)) {
      best = item;
      bestScore = score;
    }
  }
  return best;
};

/** A menu group. It opens when one of its pages opens, and stays as the user leaves it otherwise. */
function NavGroup({ active, ...props }: Omit<React.ComponentProps<typeof Collapsible>, "open" | "onOpenChange"> & { active: boolean }) {
  const [open, setOpen] = useState(active);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setOpen(true);
  }
  return <Collapsible open={open} onOpenChange={setOpen} {...props} />;
}

export function AppSidebar() {
  const pathname = usePathname();
  const { startLoading } = useNavigationLoader();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: settings } = useSettingsByGroup("appearance");

  const adminTitle =
    settings?.find((s) => s.key === "admin_title")?.value || "Admin Panel";
  const adminLogoUrl =
    settings?.find((s) => s.key === "admin_logo_url")?.value || "";
  const logoHeight =
    settings?.find((s) => s.key === "logo_height")?.value || "40";

  const searchParams = useSearchParams();

  // Use shared permission check hook
  const { hasPermission, isDeveloper, hasMinLevel } = usePermissionCheck();
  const isLoading = !user;

  // UI Block visibility state — hides sidebar items when their block is toggled OFF
  const { data: uiBlocks } = useUiBlocksData();
  const uiBlockVisibility = new Map<string, boolean>(
    (uiBlocks ?? []).map((b) => [b.id, b.visible])
  );

  // Filter menu items based on permissions + plugin state + UI block visibility
  const filterMenuItem = (item: MenuItem): boolean => {
    // Developer-only items
    if (item.developerOnly && !isDeveloper()) {
      return false;
    }

    // Level check
    if (!hasMinLevel(item.minLevel)) {
      return false;
    }

    // Permission check
    if (!hasPermission(item.permission)) {
      return false;
    }

    // UI Block visibility check — only hide when blocks have been saved AND block is explicitly OFF
    if (item.uiBlockKey && uiBlocks && uiBlocks.length > 0 && uiBlockVisibility.get(item.uiBlockKey) === false) {
      return false;
    }

    return true;
  };

  // Filter children and check if parent should be shown
  const getVisibleChildren = (children?: MenuItem[]): MenuItem[] => {
    if (!children) return [];
    return children.filter(filterMenuItem);
  };

  // Filter menu items
  const visibleMenuItems = menuItems.filter((item) => {
    if (!filterMenuItem(item)) return false;

    // If item has children, check if any children are visible
    if (item.children) {
      const visibleChildren = getVisibleChildren(item.children);
      return visibleChildren.length > 0;
    }

    return true;
  });

  // The one highlighted entry. Several entries can share an address, so the one
  // that was clicked wins over the first one in the menu.
  const [clicked, setClicked] = useState<MenuItem | null>(null);
  const active = findActiveItem(visibleLeaves(visibleMenuItems, getVisibleChildren), pathname, searchParams, clicked);
  const isChildActive = (children: MenuItem[]): boolean =>
    children.some((child) => child === active || isChildActive(getVisibleChildren(child.children)));

  // Show the page loader only for a plain left-click that navigates this tab.
  // Ctrl/Cmd/Shift/Alt-click and middle-click open a new tab or window; this
  // tab never navigates, so a loader here would stay stuck until refresh.
  const handleNavClick = (e: React.MouseEvent, item: MenuItem) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    setClicked(item);
    const { href } = item;
    if (href && !pathname.startsWith(href.split("?")[0])) startLoading();
  };

  // Renders sub-menu items at any depth. A child that has its own children
  // becomes a nested collapsible (e.g. Website Builder → Content Modules →
  // FAQs → All FAQs); before this, third-level groups rendered as dead
  // href="#" links and their pages were unreachable from the menu.
  const subGroupClass = ["group/sub-collapsible", "group/sub2-collapsible", "group/sub3-collapsible"];
  const subChevronClass = [
    "group-data-[state=open]/sub-collapsible:rotate-180",
    "group-data-[state=open]/sub2-collapsible:rotate-180",
    "group-data-[state=open]/sub3-collapsible:rotate-180",
  ];
  const renderSubItems = (items: MenuItem[], depth: number): React.ReactNode =>
    items.map((child) => {
      const grandChildren = getVisibleChildren(child.children);
      if (grandChildren.length > 0) {
        const level = Math.min(depth - 1, subGroupClass.length - 1);
        return (
          <NavGroup
            key={child.labelKey}
            active={isChildActive(grandChildren)}
            className={subGroupClass[level]}
          >
            <SidebarMenuSubItem>
              <CollapsibleTrigger asChild>
                <SidebarMenuSubButton asChild data-has-active={isChildActive(grandChildren)} className={cn("cursor-pointer", ACTIVE_GROUP)}>
                  <button type="button" className="w-full">
                    <child.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t(child.labelKey)}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`ml-auto h-3 w-3 shrink-0 transition-transform ${subChevronClass[level]}`}
                    />
                  </button>
                </SidebarMenuSubButton>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <SidebarMenuSub className="ml-2 border-l pl-2">
                  {renderSubItems(grandChildren, depth + 1)}
                </SidebarMenuSub>
              </CollapsibleContent>
            </SidebarMenuSubItem>
          </NavGroup>
        );
      }
      if (!child.href) return null;
      return (
        <SidebarMenuSubItem key={child.labelKey}>
          <SidebarMenuSubButton asChild isActive={child === active} className={ACTIVE_ITEM}>
            <Link
              href={child.href}
              aria-current={child === active ? "page" : undefined}
              onClick={(e) => handleNavClick(e, child)}
              className="flex items-center gap-2"
            >
              <child.icon className={depth > 1 ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} aria-hidden="true" />
              <span className="truncate">{t(child.labelKey)}</span>
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      );
    });

  return (
    <>
      <Sidebar>
        <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3 py-0">
          <SidebarMenu>
            <SidebarMenuItem>
              <Link
                href="/admin"
                className="flex min-w-0 items-center gap-2.5"
              >
                {adminLogoUrl ? (
                  <>
                    <img
                      src={adminLogoUrl}
                      alt={adminTitle}
                      style={{ height: `${Math.min(Number(logoHeight) || 32, 36)}px` }}
                      className="max-w-[120px] shrink-0 object-contain"
                    />
                    <span className="truncate text-[15px] font-bold leading-tight">
                      {adminTitle}
                    </span>
                  </>
                ) : (
                  <>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
                      <span className="text-primary-foreground font-bold">
                        {adminTitle.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <span className="truncate text-[15px] font-bold leading-tight">
                      {adminTitle}
                    </span>
                  </>
                )}
              </Link>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{t("nav.navigation")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleMenuItems.map((item) => {
                  const visibleChildren = getVisibleChildren(item.children);

                  if (visibleChildren.length > 0) {
                    return (
                      <NavGroup
                        key={item.labelKey}
                        active={isChildActive(visibleChildren)}
                        className="group/collapsible"
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton title={t(item.labelKey)} data-has-active={isChildActive(visibleChildren)} className={ACTIVE_GROUP}>
                              {/* shrink-0 + truncate: a long group label like
                                  "Subscription Management" otherwise wraps to two
                                  lines and pushes the chevron out of alignment. */}
                              <item.icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{t(item.labelKey)}</span>
                              <ChevronDown className="ml-auto h-4 w-4 shrink-0 transition-transform group-data-[state=open]/collapsible:rotate-180" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {renderSubItems(visibleChildren, 1)}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </NavGroup>
                    );
                  }

                  return (
                    <SidebarMenuItem key={item.labelKey}>
                      <SidebarMenuButton asChild isActive={item === active} className={ACTIVE_ITEM}>
                        <Link
                          href={item.href || "#"}
                          aria-current={item === active ? "page" : undefined}
                          onClick={(e) => handleNavClick(e, item)}
                          className="flex items-center gap-2"
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{t(item.labelKey)}</span>
                          {item.Count ? <item.Count /> : null}
                          {item.badge && (
                            <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground whitespace-nowrap">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </>
  );
}
