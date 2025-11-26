import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { BottomNav } from "@/components/BottomNav";
import { SearchFriendsPage } from "@/components/chat/SearchFriendsPage";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import woopzzingLogo from "@/assets/woopzzing-logo.png";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function Search() {
  const [user, setUser] = useState<User | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" variant="pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 pb-20">
      {/* Header with Logo */}
      <div className="sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border">
        <div className="max-w-lg mx-auto px-4 py-3 sm:py-4 flex items-center justify-center relative">
          <img src={woopzzingLogo} alt="WoopzZing" className="h-10 w-10 sm:h-12 sm:w-12" style={{ filter: "var(--logo-glow)" }} />
          <div className="absolute right-4">
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Search Content */}
      <div className="max-w-lg mx-auto px-4 py-6 sm:py-8">
        <SearchFriendsPage userId={user?.id} />
      </div>

      <BottomNav />
    </div>
  );
}
