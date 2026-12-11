
import {
  UserRound,
  UserPlus,
  UserPen,
  Users,
  ScanFace,
  Scan,
  Menu,
} from "lucide-react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";

import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";

import { useState } from "react";

const navigationItems = [
  {
    id: "add-students",
    label: "Add Students",
    icon: UserPlus,
  },
  {
    id: "student-info",
    label: "Student Info",
    icon: Users,
  },
  {
    id: "edit-students",
    label: "Edit Students",
    icon: UserPen,
  },
  {
    id: "face-enrollment",
    label: "Face Enrollment",
    icon: ScanFace,
  },
  {
    id: "face-verification",
    label: "Face Verification",
    icon: Scan,
  },
];

function SidebarContent({
  user,
  activeModule,
  onModuleChange,
  onProfileClick,
}) {
  return (
    <div className="flex h-full w-full flex-col">

      {/* Profile Section */}
      <CardContent className="p-1">
        <Button
          variant={activeModule === "profile" ? "secondary" : "ghost"}
          onClick={onProfileClick}
          className="h-auto w-full justify-start gap-3 p-2"
        >
          <Avatar className="size-11">
            <AvatarImage
              src={user.profileImage}
              alt={user.username}
            />
            <AvatarFallback>
              <UserRound className="size-5" />
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 text-left">
            <p className="truncate text-sm font-semibold">
              {user.username}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {user.role}
            </p>
          </div>
        </Button>
      </CardContent>


      {/* Navigation */}
      <CardContent className="flex-1 space-y-2 p-3">
        <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Main Menu
        </p>

        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;

          return (
            <Button
              key={item.id}
              variant={isActive ? "secondary" : "ghost"}
              className={`h-11 w-full justify-start gap-3 ${
                isActive
                  ? "bg-primary/10 font-semibold text-primary hover:bg-primary/15"
                  : "text-muted-foreground"
              }`}
              onClick={() => onModuleChange(item.id)}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </Button>
          );
        })}
      </CardContent>

    </div>
  );
}

function SidebarLayout({
  user,
  activeModule,
  onModuleChange,
  onProfileClick,
}) {
  const [open, setOpen] = useState(false);

  const handleModuleChange = (moduleId) => {
    onModuleChange(moduleId);
    setOpen(false);
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden h-full w-[260px] shrink-0 md:block">
        <Card className="h-full overflow-hidden rounded-2xl">
          <SidebarContent
            user={user}
            activeModule={activeModule}
            onModuleChange={onModuleChange}
            onProfileClick={onProfileClick}
          />
        </Card>
      </aside>

      {/* Mobile Sidebar */}
      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon">
              <Menu className="size-5" />
              <span className="sr-only">Open navigation menu</span>
            </Button>
          </SheetTrigger>

          <SheetContent
            side="left"
            className="w-[280px] p-0"
          >
            <SheetTitle className="sr-only">
              Navigation Menu
            </SheetTitle>

            <SidebarContent
              user={user}
              activeModule={activeModule}
              onModuleChange={handleModuleChange}
              onProfileClick={() => {
                onProfileClick?.();
                setOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

export default SidebarLayout;
