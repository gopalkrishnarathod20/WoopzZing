import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { BottomNav } from "@/components/BottomNav";
import woopzzingLogo from "@/assets/woopzzing-logo.png";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { FriendsList } from "@/components/chat/FriendsList";
import { LoadingSpinner } from "@/components/LoadingSpinner";

interface Friend {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

interface Profile {
  id: string;
  username: string;
  unique_id: string;
  avatar_url: string | null;
  bio: string | null;
}

const Chat = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadFriends(session.user.id);
        loadProfile(session.user.id);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadFriends(session.user.id);
        loadProfile(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Real-time notifications for friend requests
  useEffect(() => {
    if (!user?.id) return;

    const requestsChannel = supabase
      .channel('chat_friend_requests')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friend_requests',
          filter: `receiver_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('New friend request received:', payload);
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
            console.log('Friend request accepted:', payload);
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
      .channel('chat_friendships')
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
    const { data: friendships } = await supabase
      .from("friendships")
      .select("*")
      .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`);

    if (!friendships) return;

    const friendIds = friendships.map((f) =>
      f.user_id_1 === userId ? f.user_id_2 : f.user_id_1
    );

    if (friendIds.length === 0) {
      setFriends([]);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .in("id", friendIds);

    if (profiles) setFriends(profiles);
  };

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" variant="pulse" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-background via-background to-primary/5">
      {/* Header with Logo and Actions */}
      <div className="flex-none sticky top-0 z-40 bg-card/95 backdrop-blur-lg border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-2 sm:py-3 flex items-center justify-center relative">
          {/* Center Logo */}
          <img src={woopzzingLogo} alt="WoopzZing" className="h-10 w-10 sm:h-12 sm:w-12" style={{ filter: "var(--logo-glow)" }} />

          {/* Theme Toggle */}
          <div className="absolute right-4">
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Chat Content */}
      <div className="flex-1 max-w-7xl mx-auto w-full flex flex-col pb-16 sm:pb-20 overflow-hidden">
        {!selectedFriendId ? (
          <div className="flex-1 overflow-hidden">
            <div className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-border/50 bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm">
              <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                Messages
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Connect with your friends
              </p>
            </div>
            <FriendsList
              userId={user?.id}
              selectedFriendId={selectedFriendId}
              onSelectFriend={setSelectedFriendId}
            />
          </div>
        ) : (
          <ChatWindow
            userId={user?.id}
            selectedFriendId={selectedFriendId}
            onBack={() => setSelectedFriendId(null)}
          />
        )}
      </div>

      <BottomNav onHomeClick={() => setSelectedFriendId(null)} />
    </div>
  );
};

export default Chat;
