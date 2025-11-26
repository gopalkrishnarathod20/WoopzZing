import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { BottomNav } from "@/components/BottomNav";
import { PostsSection } from "@/components/posts/PostsSection";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import woopzzingLogo from "@/assets/woopzzing-logo.png";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface Friend {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

export default function Feed() {
  const [user, setUser] = useState<User | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadFriends(session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadFriends(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Real-time notifications
  useEffect(() => {
    if (!user?.id) return;

    const requestsChannel = supabase
      .channel('feed_friend_requests')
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
            loadFriends(user.id);
            toast({
              title: "Friend Request Accepted!",
              description: "Your friend request has been accepted",
            });
          }
        }
      )
      .subscribe();

    const friendshipsChannel = supabase
      .channel('feed_friendships')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friendships',
        },
        (payload) => {
          if (payload.new.user_id_1 === user.id || payload.new.user_id_2 === user.id) {
            loadFriends(user.id);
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

  const loadFriends = async (userId: string) => {
    const { data: friendshipsData } = await supabase
      .from("friendships")
      .select("user_id_1, user_id_2")
      .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

    if (friendshipsData) {
      const friendIds = friendshipsData.map((f) =>
        f.user_id_1 === userId ? f.user_id_2 : f.user_id_1
      );

      if (friendIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("*")
          .in("id", friendIds);

        if (profilesData) {
          setFriends(profilesData);
        }
      }
    }
  };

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

      {/* Stories Section */}
      <div className="max-w-lg mx-auto">
        <PostsSection userId={user?.id} friends={friends} />
      </div>

      <BottomNav />
    </div>
  );
}
