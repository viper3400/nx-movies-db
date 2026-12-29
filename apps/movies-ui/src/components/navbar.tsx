"use client";

import {
  NavbarComponent as SharedNavbarComponent,
  type NavbarMenuLink,
} from "@nx-movies-db/shared-ui";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { isCurrentUserAdmin } from "../app/services/actions/userManagement";

const menuLinks: NavbarMenuLink[] = [
  { href: "/", label: "Filmsuche" },
  { href: "/seen", label: "Gesehene Filme" },
  { href: "/edit/new", label: "Film hinzufügen" },
  { href: "/info", label: "Info" },
  { href: "/administration", label: "Administration" },
];

export default function NavbarComponent() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email ?? undefined;
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let isActive = true;
    if (!userEmail) {
      setIsAdmin(false);
      return;
    }

    void isCurrentUserAdmin()
      .then((admin) => {
        if (isActive) setIsAdmin(admin);
      })
      .catch(() => {
        if (isActive) setIsAdmin(false);
      });

    return () => {
      isActive = false;
    };
  }, [userEmail]);

  return (
    <SharedNavbarComponent
      menuLinks={
        isAdmin ? menuLinks : menuLinks.filter((link) => link.href !== "/administration")
      }
      userEmail={userEmail}
      userImage={session?.user?.image ?? undefined}
      userName={session?.user?.name ?? undefined}
      handleSignOut={() => {
        void signOut();
      }}
      handleGoogleLogout={() => {
        void signOut();
        window.open("https://accounts.google.com/Logout");
      }}
      handleGithubLogout={() => {
        void signOut();
        window.open("https://github.com/logout");
      }}
    />
  );
}
