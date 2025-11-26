import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogOut, Settings } from "lucide-react";
import { ProfileSettings } from "@/components/chat/ProfileSettings";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { BottomNav } from "@/components/BottomNav";
import { useToast } from "@/hooks/use-toast";
import woopzzingLogo from "@/assets/woopzzing-logo.png";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface Profile {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
  full_name: string | null;
}

export default function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadProfile(session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Real-time notifications
  useEffect(() => {
    if (!user?.id) return;

    const requestsChannel = supabase
      .channel('profile_friend_requests')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friend_requests',
          filter: `receiver_id=eq.${user.id}`,
        },
        () => {
          toast({
            title: "New Friend Request!",
            description: "You have received a new friend request",
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'friend_requests',
          filter: `sender_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new.status === 'accepted') {
            toast({
              title: "Friend Request Accepted!",
              description: "Your friend request has been accepted",
            });
          }
        }
      )
      .subscribe();

    const friendshipsChannel = supabase
      .channel('profile_friendships')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friendships',
        },
        (payload) => {
          if (payload.new.user_id_1 === user.id || payload.new.user_id_2 === user.id) {
            toast({
              title: "You're now friends!",
              description: "You can now start chatting",
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(requestsChannel);
      supabase.removeChannel(friendshipsChannel);
    };
  }, [user?.id]);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (data) setProfile(data);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  if (!user || !profile) {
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

      {/* Profile Content */}
      <div className="max-w-lg mx-auto px-4 py-6 sm:py-8 space-y-4 sm:space-y-6">
        <Card className="p-6 sm:p-8 bg-card/50 backdrop-blur-sm border-border/50 shadow-elegant">
          <div className="flex flex-col items-center space-y-4 sm:space-y-6">
            <Avatar className="h-24 w-24 sm:h-32 sm:w-32 border-4 border-primary/20 shadow-glow">
              <AvatarImage src={profile.avatar_url || undefined} />
              <AvatarFallback className="text-4xl bg-gradient-primary text-primary-foreground">
                {profile.username.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold">{profile.username}</h2>
              <p className="text-xs sm:text-sm text-muted-foreground">@{profile.unique_id}</p>
              {profile.bio && (
                <p className="text-muted-foreground max-w-md">{profile.bio}</p>
              )}
            </div>

            <Button
              onClick={() => setShowSettings(true)}
              className="w-full bg-gradient-primary hover:opacity-90 transition-opacity"
              size="lg"
            >
              <Settings className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          </div>
        </Card>

        <Card className="p-4 bg-card/50 backdrop-blur-sm border-border/50">
          <Button
            onClick={handleSignOut}
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
            size="lg"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </Card>
      </div>

      <ProfileSettings
        open={showSettings}
        onOpenChange={setShowSettings}
        profile={profile}
        onUpdate={() => loadProfile(user.id)}
      />

      <BottomNav />
    </div>
  );
}
