import { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { LogOut, Search } from "lucide-react";
import { FriendsList } from "./FriendsList";
import { UserProfile } from "./UserProfile";
import { PostsSection } from "@/components/posts/PostsSection";
import { ThemeToggle } from "./ThemeToggle";
import { SearchFriends } from "./SearchFriends";
import { ProfileSettings } from "./ProfileSettings";
import woopzzingLogo from "@/assets/woopzzing-logo.png";

interface Friend {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

interface SidebarProps {
  user: User | null;
  onSignOut: () => void;
  selectedFriendId: string | null;
  onSelectFriend: (friendId: string) => void;
  friends: Friend[];
}

interface Profile {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
  full_name: string | null;
}

export const Sidebar = ({ user, onSignOut, selectedFriendId, onSelectFriend, friends }: SidebarProps) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showSearchFriends, setShowSearchFriends] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (data) setProfile(data);
  };

  return (
    <div className="w-80 border-r border-border bg-card flex flex-col animate-slide-in">
      {/* Header */}
      <div className="border-b border-border bg-gradient-to-br from-card to-muted/30">
        {/* Centered Logo */}
        <div className="py-4 flex items-center justify-center relative border-b border-border/50">
          <img src={woopzzingLogo} alt="WoopzZing" className="h-12 w-12 sm:h-14 sm:w-14" style={{ filter: "var(--logo-glow)" }} />
          <div className="absolute right-4">
            <ThemeToggle />
          </div>
        </div>
        
        {/* User Profile */}
        <div className="p-4">
          <UserProfile 
            profile={profile} 
            onUpdate={loadProfile}
            onSettingsClick={() => setShowProfileSettings(true)}
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        <PostsSection userId={user?.id} friends={friends} />

        <div className="p-4 flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 hover:bg-primary/10 hover:border-primary transition-colors"
            onClick={() => setShowSearchFriends(true)}
          >
            <Search className="h-4 w-4 mr-2" />
            Find Friends
          </Button>
        </div>

        <Separator />

        <ScrollArea className="flex-1">
          <FriendsList
            userId={user?.id}
            selectedFriendId={selectedFriendId}
            onSelectFriend={onSelectFriend}
          />
        </ScrollArea>
      </div>

      <div className="p-4 border-t border-border bg-muted/30">
        <Button
          variant="ghost"
          className="w-full justify-start hover:bg-destructive/10 hover:text-destructive transition-colors"
          onClick={onSignOut}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Sign Out
        </Button>
      </div>

      <SearchFriends
        open={showSearchFriends}
        onOpenChange={setShowSearchFriends}
        userId={user?.id}
      />

      <ProfileSettings
        open={showProfileSettings}
        onOpenChange={setShowProfileSettings}
        profile={profile}
        onUpdate={loadProfile}
      />
    </div>
  );
};
