"use client";

import { ArrowLeft, Database, FileText, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NotConnectedNote } from "@/components/common/not-connected-note";
import { PermissionGuard } from "@/components/guards/permission-guard";

interface CacheItem {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
}

const cacheItems: CacheItem[] = [
  {
    id: "application",
    label: "Application Cache",
    description: "Cached application data, compiled views, and framework cache",
    icon: Database,
  },
  {
    id: "config",
    label: "Configuration Cache",
    description: "Compiled configuration files for faster loading",
    icon: FileText,
  },
  {
    id: "views",
    label: "View Cache",
    description: "Compiled template and view files",
    icon: FileText,
  },
  {
    id: "images",
    label: "Image Cache",
    description: "Cached thumbnails and optimized images",
    icon: ImageIcon,
  },
];

export function CacheContent() {
  // The Clear buttons used to wait a second and say "cleared successfully" while no
  // server cache was touched, next to made-up sizes. Hidden until a cache API exists.
  return (
    <PermissionGuard minLevel={100}>
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/admin/platform" aria-label="Back to Platform">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold">Cache Manager</h1>
          <p className="text-muted-foreground mt-1">
            Manage and clear application caches
          </p>
        </div>
      </div>

      <NotConnectedNote detail="Clearing server caches is not linked to the server yet, so the Clear buttons are hidden. Nothing on this page changes the live system." />

      <div className="grid gap-4">
        {cacheItems.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.id}>
              <CardContent className="flex items-center justify-between p-6">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">{item.label}</p>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
    </PermissionGuard>
  );
}
